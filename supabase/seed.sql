-- Fictional sample data only. Re-runnable: existing record IDs are left unchanged.
begin;
insert into public.organizations(id,name,is_demo) values('00000000-0000-4000-8000-000000000001','Hydroloo fictional public demonstration',true) on conflict do nothing;
insert into public.filtration_systems(id,organization_id,name,system_identifier,location,system_type,manufacturer,model,installation_date,maintenance_interval_days,status,notes,is_demo) values
('10000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000001','Hydroloo Demo System A','DEMO-A','North campus · Learning centre','Sediment + activated carbon','Fictional Clearbrook','CB-200',current_date-400,90,'operational','Fictional sample system. Not a real installation.',true),
('10000000-0000-4000-8000-000000000002','00000000-0000-4000-8000-000000000001','Hydroloo Demo System B','DEMO-B','Riverside · Community hall','Reverse osmosis','Fictional Bluefield','BF-450',current_date-250,60,'operational','Fictional sample system. Maintenance schedule intentionally overdue.',true),
('10000000-0000-4000-8000-000000000003','00000000-0000-4000-8000-000000000001','Hydroloo Demo System C','DEMO-C','West district · Recreation centre','UV + sediment','Fictional Streamline','SL-100',current_date-180,30,'under_inspection','Fictional sample system awaiting inspection.',true)
on conflict do nothing;
insert into public.maintenance_records(id,organization_id,system_id,maintenance_date,maintenance_type,description,technician,parts_replaced,status,is_demo) values
('20000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001',current_date-20,'Filter replacement','Fictional: routine cartridge replacement and service log.','Fictional Demo Service Team','Carbon cartridge','completed',true),
('20000000-0000-4000-8000-000000000002','00000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001',current_date-110,'Routine service','Fictional: previous scheduled service.','Fictional Demo Service Team','','completed',true),
('20000000-0000-4000-8000-000000000003','00000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000002',current_date-75,'Membrane inspection','Fictional: inspection and service record.','Fictional Demo Operations','Pre-filter','completed',true),
('20000000-0000-4000-8000-000000000004','00000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000003',current_date-27,'UV equipment check','Fictional: equipment check recorded.','Fictional Demo Operations','','completed',true),
('20000000-0000-4000-8000-000000000005','00000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000003',current_date+3,'Follow-up inspection','Fictional: scheduled inspection, not yet completed.','','','scheduled',true)
on conflict do nothing;
insert into public.water_quality_records(id,organization_id,system_id,testing_date,testing_location,ph,turbidity,total_dissolved_solids,chlorine,testing_method,testing_source,verification_status,verification_reference,notes,is_demo) values
('30000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001',current_date-18,'Fictional north outlet',7.2,0.4,120,null,'Fictional handheld instruments','Fictional Demo Operator','unverified','','Fictional measurements; no safety conclusion.',true),
('30000000-0000-4000-8000-000000000002','00000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000002',current_date-6,'Fictional hall outlet',7.0,0.8,185,0.2,'Fictional documented sample procedure','Fictional Sample Laboratory','documented','DEMO-REPORT-002 (fictional)','Fictional report reference; not an authentic laboratory result.',true),
('30000000-0000-4000-8000-000000000003','00000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000003',current_date-2,'Fictional west outlet',7.4,0.6,160,null,'Fictional lab method','Fictional Qualified Laboratory','verified','Fictional verifier: Demo Lab analyst; sample report DEMO-003','Fictional demonstration of a source-attributed verification label, not real verification.',true)
on conflict do nothing;
insert into public.issue_reports(id,organization_id,system_id,category,description,reported_date,priority,status,resolution_notes,is_demo) values
('40000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000002','maintenance_concern','Fictional: scheduled service is overdue.',current_date-5,'high','open','',true),
('40000000-0000-4000-8000-000000000002','00000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000003','equipment_malfunction','Fictional: indicator requires technician inspection.',current_date-2,'medium','in_progress','',true),
('40000000-0000-4000-8000-000000000003','00000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001','leak','Fictional: minor fitting leak reported.',current_date-22,'low','resolved','Fictional: fitting replaced during scheduled service.',true)
on conflict do nothing;
commit;
