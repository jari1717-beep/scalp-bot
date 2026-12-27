-- Wettradar: Datenbank für Supabase. Einmal im SQL-Editor ausführen.
-- Danach dich selbst freischalten (nach deiner Registrierung):  select public.mache_besitzer('deine@mail.ch');

create table public.plaene (id text primary key, name text not null, preis_rp int not null check (preis_rp >= 0), monate int not null check (monate > 0), aktiv boolean not null default true, sort int not null default 0);
create table public.einstellungen (id int primary key default 1 check (id = 1), test_tage int not null default 7 check (test_tage between 0 and 90), registrierung_offen boolean not null default true);
create table public.kunden (id uuid primary key references auth.users on delete cascade, email text not null, name text, rolle text not null default 'kunde' check (rolle in ('kunde','besitzer')), gesperrt boolean not null default false, newsletter boolean not null default false, volljaehrig_am timestamptz, agb_am timestamptz, erstellt_am timestamptz not null default now(), zuletzt_am timestamptz);
create table public.abos (kunde uuid primary key references public.kunden on delete cascade, plan text references public.plaene, status text not null check (status in ('test','aktiv','gekuendigt','abgelaufen')), beginn timestamptz not null default now(), bis timestamptz not null, gekuendigt_am timestamptz);
-- Zahlungen bleiben für die Buchhaltung erhalten, auch wenn ein Konto gelöscht wird
create table public.zahlungen (id bigint generated always as identity primary key, kunde uuid references public.kunden on delete set null, email text not null, plan text references public.plaene, betrag_rp int not null check (betrag_rp >= 0), status text not null check (status in ('bezahlt','offen','fehlgeschlagen','erstattet')), art text not null default 'Überweisung', ref text unique, datum timestamptz not null default now(), notiz text);
create table public.nachrichten (id bigint generated always as identity primary key, kunde uuid references public.kunden on delete cascade, betreff text not null check (length(betreff) between 1 and 120), text text not null check (length(text) between 1 and 4000), antwort text, status text not null default 'offen' check (status in ('offen','erledigt')), erstellt_am timestamptz not null default now(), beantwortet_am timestamptz);
create table public.notizen (kunde uuid primary key references public.kunden on delete cascade, text text not null default '');
create table public.protokoll (id bigint generated always as identity primary key, zeit timestamptz not null default now(), wer text, aktion text not null, ziel text, detail text);
create table public.daten (id text primary key, inhalt jsonb not null, stand timestamptz not null default now());
create index on public.kunden (erstellt_am); create index on public.zahlungen (datum); create index on public.zahlungen (kunde); create index on public.nachrichten (status);
insert into public.einstellungen default values;
insert into public.plaene (id, name, preis_rp, monate, sort) values ('monat', 'Monatsabo', 1900, 1, 1), ('jahr', 'Jahresabo', 19000, 12, 2);

-- Prüfungen
create function public.ist_besitzer() returns boolean language sql stable security definer set search_path = '' as $$ select exists (select 1 from public.kunden where id = auth.uid() and rolle = 'besitzer' and not gesperrt) $$;
create function public.hat_zugang() returns boolean language sql stable security definer set search_path = '' as $$ select public.ist_besitzer() or exists (select 1 from public.kunden k join public.abos a on a.kunde = k.id where k.id = auth.uid() and not k.gesperrt and a.status in ('test','aktiv','gekuendigt') and a.bis > now()) $$;

-- Neues Konto: Kundenzeile und Testphase anlegen
create function public.neues_konto() returns trigger language plpgsql security definer set search_path = '' as $$
declare e public.einstellungen;
begin
  select * into e from public.einstellungen where id = 1;
  if not e.registrierung_offen then raise exception 'Registrierung geschlossen'; end if;
  if coalesce(new.raw_user_meta_data ->> 'volljaehrig', '') <> 'true' or coalesce(new.raw_user_meta_data ->> 'agb', '') <> 'true' then raise exception 'Bestätigung von Alter und AGB fehlt'; end if;
  insert into public.kunden (id, email, name, newsletter, volljaehrig_am, agb_am) values (new.id, new.email, left(new.raw_user_meta_data ->> 'name', 80), coalesce(new.raw_user_meta_data ->> 'newsletter', '') = 'true', now(), now());
  if e.test_tage > 0 then insert into public.abos (kunde, status, bis) values (new.id, 'test', now() + make_interval(days => e.test_tage)); end if;
  return new;
end $$;
create trigger wettradar_neues_konto after insert on auth.users for each row execute function public.neues_konto();
create function public.neue_email() returns trigger language plpgsql security definer set search_path = '' as $$ begin update public.kunden set email = new.email where id = new.id; return new; end $$;
create trigger wettradar_neue_email after update of email on auth.users for each row when (old.email is distinct from new.email) execute function public.neue_email();

-- Was ein Kunde selbst tun darf
create function public.mein_besuch() returns void language sql security definer set search_path = '' as $$ update public.kunden set zuletzt_am = now() where id = auth.uid() $$;
create function public.mein_profil(p_name text, p_newsletter boolean) returns void language sql security definer set search_path = '' as $$ update public.kunden set name = left(p_name, 80), newsletter = p_newsletter where id = auth.uid() $$;
create function public.mein_abo_kuendigen() returns void language plpgsql security definer set search_path = '' as $$ begin update public.abos set status = 'gekuendigt', gekuendigt_am = now() where kunde = auth.uid() and status = 'aktiv'; if found then insert into public.protokoll (wer, aktion) values ((select email from public.kunden where id = auth.uid()), 'Abo selbst gekündigt'); end if; end $$;
create function public.meine_nachricht(p_betreff text, p_text text) returns void language plpgsql security definer set search_path = '' as $$ begin if auth.uid() is null then raise exception 'Nicht angemeldet'; end if; if (select count(*) from public.nachrichten where kunde = auth.uid() and erstellt_am > now() - interval '1 day') >= 10 then raise exception 'Zu viele Nachrichten heute'; end if; insert into public.nachrichten (kunde, betreff, text) values (auth.uid(), trim(p_betreff), trim(p_text)); end $$;
create function public.mein_konto_loeschen() returns void language plpgsql security definer set search_path = '' as $$ begin if public.ist_besitzer() then raise exception 'Das Besitzerkonto kann hier nicht gelöscht werden'; end if; insert into public.protokoll (aktion) values ('Ein Kunde hat sein Konto gelöscht'); delete from auth.users where id = auth.uid(); end $$;

-- Was nur der Besitzer tun darf
create function public.nur_besitzer() returns text language plpgsql stable security definer set search_path = '' as $$ begin if not public.ist_besitzer() then raise exception 'Kein Zugriff'; end if; return (select email from public.kunden where id = auth.uid()); end $$;
create function public.b_abo(p_kunde uuid, p_plan text, p_status text, p_bis timestamptz) returns void language plpgsql security definer set search_path = '' as $$ declare w text := public.nur_besitzer(); begin
  insert into public.abos (kunde, plan, status, bis) values (p_kunde, p_plan, p_status, p_bis) on conflict (kunde) do update set plan = excluded.plan, status = excluded.status, bis = excluded.bis, gekuendigt_am = case when excluded.status = 'gekuendigt' then coalesce(public.abos.gekuendigt_am, now()) end;
  insert into public.protokoll (wer, aktion, ziel, detail) values (w, 'Abo geändert', (select email from public.kunden where id = p_kunde), p_status || ' bis ' || to_char(p_bis, 'DD.MM.YYYY')); end $$;
create function public.b_zahlung(p_kunde uuid, p_plan text, p_betrag_rp int, p_status text, p_art text, p_datum timestamptz, p_verlaengern boolean) returns void language plpgsql security definer set search_path = '' as $$ declare w text := public.nur_besitzer(); m text; n int; begin
  select email into strict m from public.kunden where id = p_kunde;
  insert into public.zahlungen (kunde, email, plan, betrag_rp, status, art, datum) values (p_kunde, m, p_plan, p_betrag_rp, p_status, p_art, p_datum);
  if p_status = 'bezahlt' and p_verlaengern then select monate into strict n from public.plaene where id = p_plan;
    insert into public.abos (kunde, plan, status, bis) values (p_kunde, p_plan, 'aktiv', now() + make_interval(months => n)) on conflict (kunde) do update set plan = excluded.plan, status = 'aktiv', gekuendigt_am = null, beginn = case when public.abos.status = 'aktiv' then public.abos.beginn else now() end, bis = greatest(public.abos.bis, now()) + make_interval(months => n); end if;
  insert into public.protokoll (wer, aktion, ziel, detail) values (w, 'Zahlung erfasst', m, 'CHF ' || to_char(p_betrag_rp / 100.0, 'FM999990.00') || ', ' || p_status); end $$;
create function public.b_zahlung_status(p_id bigint, p_status text) returns void language plpgsql security definer set search_path = '' as $$ declare w text := public.nur_besitzer(); begin update public.zahlungen set status = p_status where id = p_id; insert into public.protokoll (wer, aktion, ziel, detail) values (w, 'Zahlung geändert', (select email from public.zahlungen where id = p_id), p_status); end $$;
create function public.b_sperren(p_kunde uuid, p_gesperrt boolean) returns void language plpgsql security definer set search_path = '' as $$ declare w text := public.nur_besitzer(); begin if p_kunde = auth.uid() then raise exception 'Du kannst dich nicht selbst sperren'; end if; update public.kunden set gesperrt = p_gesperrt where id = p_kunde; insert into public.protokoll (wer, aktion, ziel) values (w, case when p_gesperrt then 'Konto gesperrt' else 'Konto entsperrt' end, (select email from public.kunden where id = p_kunde)); end $$;
create function public.b_notiz(p_kunde uuid, p_text text) returns void language plpgsql security definer set search_path = '' as $$ begin perform public.nur_besitzer(); insert into public.notizen values (p_kunde, left(p_text, 4000)) on conflict (kunde) do update set text = excluded.text; end $$;
create function public.b_antwort(p_id bigint, p_text text) returns void language plpgsql security definer set search_path = '' as $$ begin perform public.nur_besitzer(); update public.nachrichten set antwort = p_text, status = 'erledigt', beantwortet_am = now() where id = p_id; end $$;
create function public.b_plan(p_id text, p_name text, p_preis_rp int, p_monate int, p_aktiv boolean) returns void language plpgsql security definer set search_path = '' as $$ declare w text := public.nur_besitzer(); begin insert into public.plaene (id, name, preis_rp, monate, aktiv, sort) values (p_id, p_name, p_preis_rp, p_monate, p_aktiv, 9) on conflict (id) do update set name = excluded.name, preis_rp = excluded.preis_rp, monate = excluded.monate, aktiv = excluded.aktiv; insert into public.protokoll (wer, aktion, ziel, detail) values (w, 'Abo-Angebot geändert', p_name, 'CHF ' || to_char(p_preis_rp / 100.0, 'FM999990.00')); end $$;
create function public.b_einstellungen(p_test_tage int, p_offen boolean) returns void language plpgsql security definer set search_path = '' as $$ declare w text := public.nur_besitzer(); begin update public.einstellungen set test_tage = p_test_tage, registrierung_offen = p_offen where id = 1; insert into public.protokoll (wer, aktion, detail) values (w, 'Einstellungen geändert', p_test_tage || ' Testtage, Registrierung ' || case when p_offen then 'offen' else 'geschlossen' end); end $$;
-- Nur im SQL-Editor nutzbar, nicht über die Webseite
create function public.mache_besitzer(p_email text) returns text language plpgsql security definer set search_path = '' as $$ begin update public.kunden k set rolle = 'besitzer' from auth.users u where u.id = k.id and lower(u.email) = lower(p_email) and u.email_confirmed_at is not null; if not found then return 'Kein bestätigtes Konto mit dieser E-Mail gefunden'; end if; return p_email || ' ist jetzt Besitzer'; end $$;

-- Zugriffsrechte: jede Tabelle ist zu, lesen darf nur, wer eine Regel erfüllt; geschrieben wird nur über die Funktionen oben
alter table public.plaene enable row level security; alter table public.einstellungen enable row level security; alter table public.kunden enable row level security; alter table public.abos enable row level security; alter table public.zahlungen enable row level security; alter table public.nachrichten enable row level security; alter table public.notizen enable row level security; alter table public.protokoll enable row level security; alter table public.daten enable row level security;
revoke all on all tables in schema public from anon, authenticated;
grant select on public.plaene, public.einstellungen to anon, authenticated;
grant select on public.kunden, public.abos, public.zahlungen, public.nachrichten, public.notizen, public.protokoll, public.daten to authenticated;
grant select, insert, update on public.daten to service_role;
create policy lesen on public.plaene for select using (aktiv or public.ist_besitzer());
create policy lesen on public.einstellungen for select using (true);
create policy lesen on public.kunden for select to authenticated using (id = auth.uid() or public.ist_besitzer());
create policy lesen on public.abos for select to authenticated using (kunde = auth.uid() or public.ist_besitzer());
create policy lesen on public.zahlungen for select to authenticated using (kunde = auth.uid() or public.ist_besitzer());
create policy lesen on public.nachrichten for select to authenticated using (kunde = auth.uid() or public.ist_besitzer());
create policy lesen on public.notizen for select to authenticated using (public.ist_besitzer());
create policy lesen on public.protokoll for select to authenticated using (public.ist_besitzer());
create policy lesen on public.daten for select to authenticated using (public.hat_zugang());
revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function public.ist_besitzer(), public.hat_zugang() to anon, authenticated;
grant execute on function public.mein_besuch(), public.mein_profil(text, boolean), public.mein_abo_kuendigen(), public.meine_nachricht(text, text), public.mein_konto_loeschen(), public.b_abo(uuid, text, text, timestamptz), public.b_zahlung(uuid, text, int, text, text, timestamptz, boolean), public.b_zahlung_status(bigint, text), public.b_sperren(uuid, boolean), public.b_notiz(uuid, text), public.b_antwort(bigint, text), public.b_plan(text, text, int, int, boolean), public.b_einstellungen(int, boolean) to authenticated;
