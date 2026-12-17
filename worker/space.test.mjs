import {test} from 'node:test'
import assert from 'node:assert/strict'
import worker from '../dist/server/index.js'
import {localDB} from './sqlite.mjs'

function setup(t){
  const DB=localDB()
  t.after(()=>DB.close())
  const build=(actor='')=>{
    let member
    return async (action='',data=null,status=200)=>{
      const headers={'content-type':'application/json','x-jbr-space':'1',origin:'https://test.invalid'}
      if(actor)headers['oai-authenticated-user-id']=actor
      const request=new Request('https://test.invalid/api/space'+(action?'/'+action:''),{
        headers,method:data?'POST':'GET',body:data?JSON.stringify({...data,member}):undefined})
      const res=await worker.fetch(request,{DB})
      const result=await res.json()
      assert.equal(res.status,status,JSON.stringify(result).slice(0,500))
      assert.match(res.headers.get('cache-control'),/no-store/)
      if(!action)member=result.team?.me
      return result
    }
  }
  const init={enterprise:'TEST',alias:'A',name:'OEM'}
  return {build,init,DB}
}

test('anonymous and cross-site writes blocked, legacy assets and Space bundled',async t=>{
  const {build,DB}=setup(t)
  await build()('',null,401)
  const forbidden=await worker.fetch(new Request('https://test.invalid/api/space/start',{
    method:'POST',headers:{'oai-authenticated-user-id':'A','content-type':'application/json',
    'x-jbr-space':'1',origin:'https://other.invalid'},body:'{}'}),{DB})
  assert.equal(forbidden.status,403)
  for(const path of ['/','/factory-assets/space.js','/factory-assets/space.css','/owner.html','/store.html','/geo/us.json']){
    const r=await worker.fetch(new Request('https://test.invalid'+path),{DB})
    assert.equal(r.status,200,path)
    assert.ok((await r.arrayBuffer()).byteLength>500)
  }
})

test('multiple businesses, overlapping buyers and multiple inquiries remain independent',async t=>{
  const {build,init}=setup(t), a=build('a'),b=build('b')
  assert.equal((await a()).team,null)
  const one=(await a('start',init)).id
  await a()
  const two=(await a('business',{name:'Retail',brand:'house'})).id
  const p=(await a('buyer',{name:'Same name',region:'US'})).id
  const q=(await a('buyer',{name:'Same name',region:'DE'})).id
  const task={business_id:one,buyer_id:p,subject:'Coping',stage:'new',note:'first'}
  const deal=(await a('deal',{...task,source:'local:1700000000001'})).id
  await a('deal',{...task,source:'local:1700000000001'},409)
  await a('deal',{...task,subject:'Pavers'})
  await a('deal',{...task,business_id:two})
  await a('deal',{...task,buyer_id:q})
  await a('deal',{...task,assignee:'missing'},409)
  await a('deal',{...task,due:'2026-02-29'},400)
  await a('deal',{...task,source:'market:1'},403)
  await a('follow',{id:deal,revision:1,stage:'quote',note:'revised',due:'2026-12-31'})
  await a('follow',{id:deal,revision:1,stage:'closed',note:'stale'},409)
  assert.equal((await a('history/'+deal)).items.length,2)
  const result=await a()
  assert.equal(result.deals.length,4)
  assert.equal(result.deals.filter(d=>d.note==='first').length,3)
  await b('start',init)
  await b()
  await b('deal',task,409)
  await b('follow',{id:deal,revision:2,stage:'new',note:'wrong'},409)
  assert.deepEqual((await b('history/'+deal)).items,[])
  assert.deepEqual((await b()).deals,[])
  await a('archive',{id:one,revision:1})
  await a('deal',task,409)
  await a('restore',{id:one,revision:2})
  await a('edit_buyer',{id:p,name:'Updated',revision:1})
  await a('edit_business',{id:one,name:'New name',revision:3})
  assert.equal((await a()).buyers.find(x=>x.id===p).name,'Updated')
})

test('one Space per user, single-use invitations, handover and revocation',async t=>{
  const {build,init}=setup(t)
  const owner=build('a'), other=build('b'), outsider=build('c')
  const business_id=(await owner('start',init)).id
  await owner('start',init,409)
  await owner()
  const old=await owner('invite',{})
  await owner('cancel',{})
  await other('join',{alias:'C',code:old.code},409)
  const {code}=await owner('invite',{})
  await other('join',{alias:'B',code})
  const b=await other()
  await outsider('join',{alias:'C',code},409)
  assert.equal(b.team.name,'TEST')
  await other('invite',{},403)
  const buyer_id=(await other('buyer',{name:'Company'})).id
  const {id}=await owner('deal',{business_id,buyer_id,assignee:b.team.me,subject:'Request',note:'Received',stage:'new'})
  await other('follow',{id,revision:1,note:'Sample requested',stage:'sample'})
  assert.equal((await owner()).deals[0].author,'B')
  await owner('remove',{id:b.team.me})
  await other('follow',{id,revision:2,note:'No access',stage:'sample'},403)
  assert.equal((await other()).team,null)
  assert.equal((await owner('history/'+id)).items.length,2)
})


test('four businesses with 48 buyers, repeat follow-ups and paginated history',async t=>{
  const {build,init}=setup(t), a=build('operator')
  const businesses=[(await a('start',init)).id]
  await a()
  for(let n=2;n<=4;n++)businesses.push((await a('business',{name:'TEST '+n})).id)
  let first
  for(let i=0;i<48;i++){
    const buyer_id=(await a('buyer',{name:'TEST '+i})).id
    const deal=await a('deal',{business_id:businesses[i%4],buyer_id,stage:'new',note:'Enquiry',subject:'Trial'})
    if(!i) first=deal.id
  }
  for(let i=1;i<53;i++)await a('follow',{id:first,revision:i,stage:'talk',note:'Check '+i})
  const result=await a()
  assert.equal(result.businesses.length,4)
  assert.equal(result.buyers.length,48)
  assert.equal(result.deals.length,48)
  assert.equal(result.deals.find(d=>d.id===first).revision,53)
  assert.equal((await a('history/'+first)).items.length,50)
  assert.deepEqual((await a('history/'+first+'?before=4')).items.map(x=>x.revision),[3,2,1])
})
