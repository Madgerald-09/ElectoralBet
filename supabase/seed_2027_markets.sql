-- Official 2027 election records only. No opening odds are invented and every
-- seeded market remains suspended until an authorized admin prices and opens it.
-- Election dates follow INEC's current Full Election Calendar (checked 2026-12-06).
do $$
declare
  v_event_id uuid;
  v_market_id uuid;
  v_election_source constant text := 'https://www.inecnigeria.org/elections/calendar/';
  v_presidential_candidates constant text := 'https://www.inecnigeria.org/documents/uploads/2026/10/b5af9099-864c-4d5e-924d-e1a2c771c529-final-list-presidential.pdf';
begin
  insert into public.events(title,category,state_code,election_date,status,source_name,source_url)
  values('2027 Nigeria Presidential Election','PRESIDENTIAL',null,'2027-01-16 00:00:00 Africa/Lagos','UPCOMING','INEC Election Calendar',v_election_source)
  on conflict(title,election_date) do update set source_name=excluded.source_name,source_url=excluded.source_url
  returning id into v_event_id;

  insert into public.markets(event_id,title,market_type,status,is_suspended,resolution_method,resolution_source)
  values(v_event_id,'Outright Winner','OUTRIGHT_WINNER','SUSPENDED',true,'Winner is the candidate declared elected by the official INEC Returning Officer.','https://www.inecnigeria.org/')
  on conflict(event_id,market_type,title) do nothing returning id into v_market_id;
  if v_market_id is null then select id into v_market_id from public.markets where event_id=v_event_id and market_type='OUTRIGHT_WINNER' and title='Outright Winner'; end if;

  insert into public.outcomes(market_id,outcome_label,candidate_name,running_mate,party_code,odds,source_name,source_url)
  values
    (v_market_id,'AA — RUFAI ADEKUNLE F OMO-AJE','RUFAI ADEKUNLE F OMO-AJE','SHEHU HUSSAINI','AA',null,'INEC Official Candidate List',v_presidential_candidates),
    (v_market_id,'AAC — SOWORE OMOYELE','SOWORE OMOYELE','MAGASHI HARUNA GARBA','AAC',null,'INEC Official Candidate List',v_presidential_candidates),
    (v_market_id,'ADC — ABUBAKAR ATIKU','ABUBAKAR ATIKU','AMAECHI CHIBUIKE ROTIMI','ADC',null,'INEC Official Candidate List',v_presidential_candidates),
    (v_market_id,'ADP — ABBAS-BIN ALIYU','ABBAS-BIN ALIYU','IKE CHINAZAM','ADP',null,'INEC Official Candidate List',v_presidential_candidates),
    (v_market_id,'APC — TINUBU BOLA AHMED','TINUBU BOLA AHMED','SHETTIMA KASHIM','APC',null,'INEC Official Candidate List',v_presidential_candidates),
    (v_market_id,'APM — MAKINDE OLUSEYI ABIODUN','MAKINDE OLUSEYI ABIODUN','MUSA LAWAL DAURA','APM',null,'INEC Official Candidate List',v_presidential_candidates),
    (v_market_id,'APP — YUSUF KABIRU','YUSUF KABIRU','OFORDILE PEACE EGOBIA','APP',null,'INEC Official Candidate List',v_presidential_candidates),
    (v_market_id,'BP — ADENUGA SUNDAY','ADENUGA SUNDAY','MUSTAPHA USMAN TURAKI','BP',null,'INEC Official Candidate List',v_presidential_candidates),
    (v_market_id,'DLA — ADEBISI MOSES OLUSOJI','ADEBISI MOSES OLUSOJI','ABUBAKAR NAFISAT USAKU','DLA',null,'INEC Official Candidate List',v_presidential_candidates),
    (v_market_id,'LP — OKEREKE SUNDAY CHIBUZO','OKEREKE SUNDAY CHIBUZO','KONTO HAJJA BINTU','LP',null,'INEC Official Candidate List',v_presidential_candidates),
    (v_market_id,'NDC — OBI PETER GREGORY','OBI PETER GREGORY','MUSA MOHAMMED RABIU KWANKWASO','NDC',null,'INEC Official Candidate List',v_presidential_candidates),
    (v_market_id,'NDP — OKWORI ADA ELIZABETH FREDRICK','OKWORI ADA ELIZABETH FREDRICK','CHUKWUEMEKA UCHENNA ANTHONY','NDP',null,'INEC Official Candidate List',v_presidential_candidates),
    (v_market_id,'NRM — OKEREKE NKEM ESTHER','OKEREKE NKEM ESTHER','SULAIMAN NASIR MUHAMMED','NRM',null,'INEC Official Candidate List',v_presidential_candidates),
    (v_market_id,'PDP — ONOR SANDY OJANG','ONOR SANDY OJANG','UMARU BABANGIDA','PDP',null,'INEC Official Candidate List',v_presidential_candidates),
    (v_market_id,'PRP — DUKE DONALD','DUKE DONALD','MOHAMMED SULE','PRP',null,'INEC Official Candidate List',v_presidential_candidates),
    (v_market_id,'SDP — ADEBAYO ADEWOLE EBENEZER','ADEBAYO ADEWOLE EBENEZER','BUGAJE USMAN MUHAMMED','SDP',null,'INEC Official Candidate List',v_presidential_candidates),
    (v_market_id,'YPP — AGADA PETER ADA','AGADA PETER ADA','KEY PATIENCE NDIDI','YPP',null,'INEC Official Candidate List',v_presidential_candidates),
    (v_market_id,'ZLP — NWANYANWU DANIEL DABERECHUKWU','NWANYANWU DANIEL DABERECHUKWU','HASSAN KHALID','ZLP',null,'INEC Official Candidate List',v_presidential_candidates)
  on conflict(market_id,outcome_label) do update set candidate_name=excluded.candidate_name,running_mate=excluded.running_mate,party_code=excluded.party_code,source_name=excluded.source_name,source_url=excluded.source_url;

  -- State markets are created from INEC's published final-list archive. Their
  -- candidate outcomes can be added in /admin directly from each linked PDF.
  insert into public.events(title,category,state_code,election_date,status,source_name,source_url)
  values
    ('2027 Abia Governorship Election','GOVERNORSHIP','ABIA','2027-02-06 00:00:00 Africa/Lagos','UPCOMING','INEC Election Calendar',v_election_source),
    ('2027 Kaduna Governorship Election','GOVERNORSHIP','KADUNA','2027-02-06 00:00:00 Africa/Lagos','UPCOMING','INEC Election Calendar',v_election_source),
    ('2027 Kano Governorship Election','GOVERNORSHIP','KANO','2027-02-06 00:00:00 Africa/Lagos','UPCOMING','INEC Election Calendar',v_election_source),
    ('2027 Lagos Governorship Election','GOVERNORSHIP','LAGOS','2027-02-06 00:00:00 Africa/Lagos','UPCOMING','INEC Election Calendar',v_election_source),
    ('2027 Oyo Governorship Election','GOVERNORSHIP','OYO','2027-02-06 00:00:00 Africa/Lagos','UPCOMING','INEC Election Calendar',v_election_source),
    ('2027 Rivers Governorship Election','GOVERNORSHIP','RIVERS','2027-02-06 00:00:00 Africa/Lagos','UPCOMING','INEC Election Calendar',v_election_source)
  on conflict(title,election_date) do update set source_name=excluded.source_name,source_url=excluded.source_url;

  insert into public.markets(event_id,title,market_type,status,is_suspended,resolution_method,resolution_source)
  select e.id,'Outright Winner','OUTRIGHT_WINNER','SUSPENDED',true,'Winner is the candidate declared elected by the official INEC Returning Officer.','https://www.inecnigeria.org/'
  from public.events e where e.category='GOVERNORSHIP' and e.title in (
    '2027 Abia Governorship Election','2027 Kaduna Governorship Election','2027 Kano Governorship Election',
    '2027 Lagos Governorship Election','2027 Oyo Governorship Election','2027 Rivers Governorship Election'
  )
  on conflict(event_id,market_type,title) do nothing;
end;
$$;
