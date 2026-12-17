// Only imported by local preview and tests. No HTTP or test identity in the deployed code.
import { DatabaseSync } from 'node:sqlite'
import { readFileSync } from 'node:fs'

export function localDB(filename=':memory:'){
  const db=new DatabaseSync(filename)
  db.exec('PRAGMA foreign_keys=ON')
  db.exec(readFileSync(new URL('../drizzle/0000_business_space.sql',import.meta.url),'utf8'))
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
