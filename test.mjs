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
 s=await call('start',{...host,version:s.version})
 assert.equal(s.hand.length,6)
 assert.deepEqual(s.hand,(await call('state',host)).hand)
 assert(!s.players.some(p=>p.token||p.hand))
 assert((await call('draw',{...seats[(s.turn+1)%6],version:s.version})).error)
 for(let k=0;k<500&&s.phase==='play';k++){
  const user=seats[s.turn]
  s=await call('state',user)
  const a=s.hand.find(x=>s.tops.some(t=>x.c===t.c||x.n===t.n||x.n+t.n===10))
  const pile=a?s.tops.findIndex(t=>a.c===t.c||a.n===t.n||a.n+t.n===10):0
  const prev=s
  s=await call(a?'play':'draw',{...user,version:s.version,id:a?.id,pile})
  assert(!s.error)
  if(a)assert.equal(s.turn,s.tops[0].n===s.tops[1].n?prev.turn:(prev.turn+1)%6)
 }
 assert.equal(s.phase,'end')
 assert.equal(s.hand.length,0)
 s=await call('start',{...host,version:s.version})
 assert.equal(s.phase,'play')
 await call('leave',host)
 assert.equal((await call('state',seats[1])).me,0)
 console.log('OK • 6 jogadores, lotação, privacidade, turnos, vitória, revanche e saída')
}finally{server.kill()}
