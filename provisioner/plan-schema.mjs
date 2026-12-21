const invalid=()=>{throw new Error('invalid_plan')}
const ref=value=>typeof value==='string'&&/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,79}$/.test(value)?value:invalid()
const hasSecret=value=>/omb_(?:sess|install|token)_|«redacted \d+ chars»/i.test(value)
function text(value,limit,required=true) {
  if(typeof value!=='string'||value.trim().length>limit||value.includes('\0')||hasSecret(value)||required&&!value.trim())invalid()
  return value.trim()
}
const line=(value,limit)=>/[\r\n]/.test(value)?invalid():text(value,limit)
function schema(value,fields) {
  if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).some(k=>!fields.includes(k)))invalid()
}
function entries(rows,fields,max,normalize) {
  if(!Array.isArray(rows)||!rows.length||rows.length>max)invalid()
  const ids=new Set(),names=new Set()
  return rows.map(row=>{
    schema(row,fields.split(' '))
    const id=ref(row.id),record=normalize(row),name=record.name.toLowerCase()
    if(ids.has(id)||names.has(name))invalid()
    ids.add(id);names.add(name)
    return {id,...record}
  })
}

export function validatePlan(value) {
  schema(value,['businesses','departments','agents'])
  const businesses=entries(value.businesses,'id name region brand mode memo',20,row=>({
    name:line(row.name,90),region:text(row.region??'',80,false),brand:text(row.brand??'',80,false),
    mode:text(row.mode??'',80,false),memo:text(row.memo??'',1000,false)
  }))
  const business=id=>id===''||id===undefined?'':businesses.some(x=>x.id===id)?id:invalid()
  const departments=entries(value.departments,'id name scope purpose business_ref',20,row=>({
    name:line(row.name,60),scope:text(row.scope,400),purpose:text(row.purpose,1000),business_ref:business(row.business_ref)
  }))
  const agents=entries(value.agents,'id name title responsibilities style personality habits department_id business_ref',40,row=>{
    const dept=departments.find(x=>x.id===row.department_id)
    if(!dept||dept.business_ref&&dept.business_ref!==row.business_ref||
       !Array.isArray(row.responsibilities)||row.responsibilities.length<1||row.responsibilities.length>12)invalid()
    return {name:line(row.name,100),title:line(row.title,200),responsibilities:row.responsibilities.map(x=>text(x,500)),
      style:text(row.style,500),personality:text(row.personality,500),habits:text(row.habits,1000),
      department_id:dept.id,business_ref:business(row.business_ref)}
  })
  if(departments.some(d=>!agents.some(a=>a.department_id===d.id)))invalid()
  const plan={businesses,departments,agents}
  if(new TextEncoder().encode(JSON.stringify(plan)).byteLength>48000)invalid()
  return plan
}
