import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {setTimeout as wait} from 'node:timers/promises'
const port=31000+Math.floor(Math.random()*10000)
const server=spawn(process.execPath,['server.mjs'],{env:{...process.env,PORT:String(port)},stdio:'inherit'})
const url='http://127.0.0.1:'+port
async function call(op,body={}){
 const res=await fetch(url+'/api',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...body,op})})
 return res.json()
}
try{
 for(let i=0;i<50;i++){
  await wait(50)
  if(await fetch(url+'/health').catch(()=>null))break
 }
 const html=await (await fetch(url)).text()
 new Function(html.split('<script>')[1].split('</script>')[0])
 const host=await call('create',{name:'Luan'})
 const seats=[host]
 for(let i=1;i<=6;i++){
  const user=await call('join',{code:host.code,name:'Amigo'+i})
  if(i===6)assert.equal(user.error,'Sala cheia.')
  else{assert(user.token);seats.push(user)}
 }
 let s=await call('state',host)
 assert.equal(s.players.length,6)
 assert((await call('start',{...seats[1],version:s.version})).error)
 assert.deepEqual(Object.keys(s.rules).sort(),['size','stack','time'])
 for(const key of ['sum','bonus'])assert((await call('rule',{...host,key,value:true,version:s.version})).error)
 const seen=new Set()
 for(const stack of [true,false]){
  for(const [key,value] of Object.entries({size:9,time:60,stack})){
   const body={key,value,version:s.version}
   assert((await call('rule',{...seats[1],...body})).error)
   s=await call('rule',{...host,...body})
   assert.equal(s.rules[key],value)
  }
  for(let round=0;round<4;round++){
   s=await call('start',{...host,version:s.version})
   assert.equal(s.hand.length,9)
   assert.equal(s.stock,104-6*9-1)
   assert.equal(typeof s.top.n,'number')
   assert(!('tops' in s))
   assert.deepEqual(s.hand,(await call('state',host)).hand)
   assert(!s.players.some(p=>p.token||p.hand))
   assert((await call('draw',{...seats[(s.turn+1)%6],version:s.version})).error)
   assert((await call('rule',{...host,key:'stack',value:!stack,version:s.version})).error)
   for(let k=0;k<500&&s.phase==='play';k++){
    const user=seats[s.turn]
    s=await call('state',user)
    for(const a of s.hand){
     const t=s.top
     const valid=s.debt?['+2','+4'].includes(a.n)&&Number(a.n)>=Number(t.n)
       :a.c===4||a.c===t.c||a.n===t.n
     assert.equal(a.playable,valid)
    }
    const invalid=s.hand.find(x=>!x.playable)
    if(invalid)assert((await call('play',{...user,version:s.version,id:invalid.id,color:2})).error)
    const a=s.hand.find(x=>x.playable&&typeof x.n==='string')||s.hand.find(x=>x.playable)
    const prev=s,body={...user,version:s.version,id:a?.id}
    if(a?.c===4)assert((await call('play',{...body,color:9})).error)
    s=await call(a?'play':'draw',{...body,color:2})
    assert(!s.error,s.error)
    if(s.phase==='end')break
    let steps=1
    if(a){
     seen.add(a.n)
     assert.equal(s.top.c,a.c===4?2:a.c)
     assert.equal(s.dir,a.n==='inverter'?-prev.dir:prev.dir)
     if(['+2','+4'].includes(a.n)){
      if(stack)assert.equal(s.debt,prev.debt+Number(a.n))
      else{
       const j=(prev.turn+prev.dir+6)%6
       assert.equal(s.players[j].count,prev.players[j].count+Number(a.n))
       steps=2
      }
     }
     if(a.n==='bloquear')steps=2
    }else{
     assert.equal(s.debt,0)
     assert.equal(s.hand.length,prev.hand.length+Math.min(prev.stock,prev.debt||1))
    }
    assert.equal(s.turn,(prev.turn+steps*s.dir+6)%6)
   }
   assert.equal(s.phase,'end')
   assert.equal(s.hand.length,0)
  }
 }
 console.log('Ações observadas:',[...seen].filter(x=>typeof x==='string'))
 s=await call('start',{...host,version:s.version})
 assert.equal(s.phase,'play')
 await call('leave',host)
 assert.equal((await call('state',seats[1])).me,0)
 console.log('OK • 6 jogadores, lotação, privacidade, turnos, vitória, revanche e saída')
}finally{server.kill()}
