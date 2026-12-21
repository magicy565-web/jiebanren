// Only imported by local preview and tests. No HTTP or test identity in the deployed code.
import { DatabaseSync } from 'node:sqlite'
import { readFileSync } from 'node:fs'

export function localDB(filename=':memory:'){
  const db=new DatabaseSync(filename)
  db.exec('PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000')
  db.exec(readFileSync(new URL('../drizzle/0000_business_space.sql',import.meta.url),'utf8'))
  db.exec(readFileSync(new URL('../drizzle/0001_onboarding_openmausbot.sql',import.meta.url),'utf8'))
  db.exec(readFileSync(new URL('../drizzle/0002_native_agent.sql',import.meta.url),'utf8'))
  db.exec(readFileSync(new URL('../drizzle/0003_business_audit.sql',import.meta.url),'utf8'))
  db.exec(readFileSync(new URL('../drizzle/0004_native_external.sql',import.meta.url),'utf8'))
  db.exec(readFileSync(new URL('../drizzle/0005_space_mutations.sql',import.meta.url),'utf8'))
  db.exec(readFileSync(new URL('../drizzle/0006_business_commerce.sql',import.meta.url),'utf8'))
  db.exec(readFileSync(new URL('../drizzle/0007_commerce_imports.sql',import.meta.url),'utf8'))
  if(!db.prepare("PRAGMA table_info(jbr_provisioning_jobs)").all().some(col=>col.name==='completion_hash'))
    db.exec("ALTER TABLE jbr_provisioning_jobs ADD COLUMN completion_hash TEXT NOT NULL DEFAULT ''")
  return {
    prepare(sql){
      const stmt=db.prepare(sql)
      return { bind: (...values)=>({
        first:()=>stmt.get(...values),
        all:()=>({results:stmt.all(...values)}),
        run:()=>/^\s*SELECT/i.test(sql)?{results:stmt.all(...values)}:{meta:stmt.run(...values)}
      })}
    },
    batch(statements){
      db.exec('BEGIN IMMEDIATE')
      try{
        const result=statements.map(s=>s.run())
        db.exec('COMMIT')
        return result
      }catch(e){
        db.exec('ROLLBACK')
        throw e
      }
    },
    close:()=>db.close()
  }
}
