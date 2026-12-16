import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
const db = new PGlite();
const a = crypto.randomUUID(),
  b = crypto.randomUUID();
await db.exec(`create role anon;create role authenticated;create schema auth;create table auth.users(id uuid primary key);
insert into auth.users values ('${a}'),('${b}');
create function auth.uid() returns uuid language sql stable as $$select current_setting('test.uid')::uuid$$;
grant usage on schema auth to authenticated;`);
for (const name of ["schema", "hw3", "individual_project"])
  await db.exec(readFileSync("supabase/" + name + ".sql", "utf8"));
const insert = `insert into annual_plans(id,input,purchases,start_month,is_educational,request_id) values(gen_random_uuid(),'{"educational":true}','[]','2026-12',true,gen_random_uuid())`;
await db.exec(`set role authenticated;set test.uid='${a}';${insert};`);
assert.equal((await db.query("select * from annual_plans")).rows.length, 1);
await assert.rejects(
  db.exec(`update annual_plans set user_id='${b}'`),
  /row-level security/,
);
await db.exec(`set test.uid='${b}'`);
assert.equal((await db.query("select * from annual_plans")).rows.length, 0);
assert.equal(
  (await db.query("update annual_plans set start_month='2027-01' returning id"))
    .rows.length,
  0,
);
await assert.rejects(
  db.exec(
    insert
      .replace("(id,", "(user_id,id,")
      .replace("values(", "values('" + a + "',"),
  ),
  /row-level security/,
);
await db.exec("reset role;set role anon");
await assert.rejects(
  db.exec("select * from annual_plans"),
  /permission denied/,
);
await db.close();
console.log(
  "PostgreSQL migrations, owner checks, cross-account isolation and anonymous denial passed",
);
