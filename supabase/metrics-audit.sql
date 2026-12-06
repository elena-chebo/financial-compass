with event_window as (
 select * from public.events order by created_at desc,id desc limit 10000
), latest as (
 select distinct on (is_educational,calculation_id) * from event_window
 where kind='saved' order by is_educational,calculation_id,created_at desc,id desc
), modes as (select true as educational union all select false)
select jsonb_build_object(
 'captured_at',now(),
 'window_count',(select count(*) from event_window),
 'metrics',(select jsonb_agg(jsonb_build_object(
   'is_educational',m.educational,
   'started',(select count(distinct calculation_id) from event_window where is_educational=m.educational and kind='started'),
   'completed',(select count(distinct calculation_id) from event_window where is_educational=m.educational and kind='completed'),
   'saved',(select count(distinct calculation_id) from event_window where is_educational=m.educational and kind='saved'),
   'save_error',(select count(*) from event_window where is_educational=m.educational and kind='save_error'),
   'choices',(select coalesce(jsonb_object_agg(choice,n),'{}'::jsonb) from (select choice,count(*) n from latest where is_educational=m.educational group by choice) q),
   'event_ids',(select coalesce(jsonb_agg(id order by created_at desc,id desc),'[]'::jsonb) from event_window where is_educational=m.educational)
 )) from modes m)
) as audit;
