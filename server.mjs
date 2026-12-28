import {createServer} from 'node:http'
import {randomUUID,randomInt} from 'node:crypto'
import {readFileSync} from 'node:fs'

const html=readFileSync(new URL('index.html',import.meta.url))
const rooms=new Map()
function check(ok,msg='Jogada inválida'){if(!ok)throw Error(msg)}
function shuffle(cards){
  for(let i=cards.length-1;i>0;i--){
    const j=randomInt(i+1)
    ;[cards[i],cards[j]]=[cards[j],cards[i]]
  }
  return cards
}
const options={size:[5,6,7,9],time:[20,45,60,90],stack:[true,false],sum:[true,false],bonus:[true,false]}
const wild=a=>a.n==='cor'||a.n==='+4'
const attack=a=>a.n==='+2'||a.n==='+4'
function start(r){
  const cards=[]
  for(let c=0;c<4;c++){
    for(let copy=0;copy<2;copy++)
      for(const n of [1,2,3,4,5,6,7,8,9,'+2','inverter','bloquear'])cards.push({c,n})
    cards.push({c:4,n:'cor'},{c:4,n:'+4'})
  }
  const deck=shuffle(cards.map((a,id)=>({...a,id})))
  const tops=[0,1].map(()=>deck.splice(deck.findIndex(a=>typeof a.n==='number'),1)[0])
  for(const p of r.players)p.hand=deck.splice(0,r.rules.size)
  Object.assign(r,{deck,tops,used:[],phase:'play',dir:1,debt:0,pile:null,
    turn:randomInt(r.players.length),message:'Escolha uma carta e depois uma pilha.'})
}
function legal(r,a,j){
  const t=r.tops[j]
  if(r.debt)return j===r.pile&&attack(a)&&Number(a.n)>=Number(t.n)
  return wild(a)||a.c===t.c||a.n===t.n||(r.rules.sum&&a.n+t.n===10)
}
function draw(r,p){
  let count=0
  const amount=r.debt||1
  while(count<amount){
    if(!r.deck.length)r.deck=shuffle(r.used.splice(0))
    if(!r.deck.length)break
    p.hand.push(r.deck.pop())
    count++
  }
  r.debt=0
  r.pile=null
  return p.name+(count?' comprou '+count+(count===1?' carta.':' cartas.'):' passou.')
}
function play(r,p,b){
  const j=b.pile,a=p.hand.find(x=>x.id===b.id)
  check([0,1].includes(j)&&a&&legal(r,a,j))
  if(wild(a))check([0,1,2,3].includes(b.color),'Escolha uma cor.')
  p.hand.splice(p.hand.indexOf(a),1)
  const top=r.tops[j]
  r.used.push(wild(top)?{...top,c:4}:top)
  r.tops[j]=wild(a)?{...a,c:b.color}:a
  r.message=p.name+' jogou '+a.n+'.'
  if(!p.hand.length){
    r.phase='end'
    r.message=p.name+' venceu!'
    r.debt=0
    r.version++
    return
  }
  let steps=1
  if(attack(a)){
    r.debt+=Number(a.n)
    r.pile=j
    if(!r.rules.stack){
      r.message+=' '+draw(r,r.players[next(r)])
      steps=2
    }
  }else if(a.n==='inverter'){
    r.dir*=-1
    r.message=p.name+' inverteu o sentido.'
    if(r.players.length===2)steps=0
  }else if(a.n==='bloquear'){
    r.message=p.name+' bloqueou '+r.players[next(r)].name+'.'
    steps=2
  }else if(r.rules.bonus&&typeof a.n==='number'&&r.tops[1-j].n===a.n){
    steps=0
    r.message+=' Dupla! Joga de novo.'
  }
  advance(r,steps)
}
function next(r,steps=1){
  const n=r.players.length
  return (r.turn+steps*r.dir+n)%n
}
const online=p=>Date.now()-p.seen<12000
function maintain(r){
  if(!r.players.length)return
  if(!online(r.players[0])&&Date.now()-r.players[0].seen>30000){
    const i=r.players.findIndex(online)
    if(i>0){
      r.players.push(...r.players.splice(0,i))
      if(r.phase==='play')r.turn=(r.turn-i+r.players.length)%r.players.length
      r.version++
    }
  }
  if(r.phase==='play'&&Date.now()>r.deadline){
    r.message=r.debt?draw(r,r.players[r.turn]):r.players[r.turn].name+' perdeu a vez por tempo.'
    advance(r)
  }
}
function advance(r,steps=1){
  r.turn=next(r,steps)
  r.deadline=Date.now()+r.rules.time*1000
  r.version++
}
function action(b){
  let code=String(b.code||'').toUpperCase(),r=rooms.get(code)
  const now=Date.now()
  if(['create','join'].includes(b.op)){
    const name=String(b.name||'').trim()
    check(name.length&&name.length<=16,'Digite um apelido de até 16 caracteres.')
    if(b.op==='create'){
      check(rooms.size<2000,'Servidor cheio.')
      do{code=Array.from({length:5},()=>'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[randomInt(32)]).join('')}while(rooms.has(code))
      r={players:[],phase:'wait',version:0,rules:{size:7,time:45,stack:true,sum:true,bonus:true}}
      rooms.set(code,r)
    }
    check(r,'Sala não encontrada.')
    if(r.phase==='wait')r.players=r.players.filter(p=>now-p.seen<60000)
    check(r.phase==='wait','Partida em andamento.')
    check(r.players.length<6,'Sala cheia.')
    check(!r.players.some(p=>p.name.toLowerCase()===name.toLowerCase()),'Apelido já usado.')
    const token=randomUUID()
    r.players.push({name,token,seen:now,hand:[]})
    r.version++
    return {token,code}
  }
  const p=r?.players.find(x=>x.token===b.token)
  check(p,'Sessão encerrada.')
  p.seen=now
  maintain(r)
  const ps=r.players,i=ps.indexOf(p)
  if(b.op==='leave'){
    const current=ps[r.turn]
    ps.splice(i,1)
    if(!ps.length)rooms.delete(code)
    else if(r.phase==='play'){
      r.deck=shuffle(r.deck.concat(p.hand))
      if(ps.length===1){r.phase='wait';ps[0].hand=[]}
      else{
        r.turn=current===p?(i+ps.length+(r.dir===1?0:-1))%ps.length:ps.indexOf(current)
        r.message=p.name+' saiu.'
        if(current===p)advance(r,0)
      }
    }
    r.version++
    return {}
  }
  if(b.op!=='state'){
    check(b.version===r.version,'A mesa mudou. Tente novamente.')
    if(b.op==='rule'){
      check(i===0&&r.phase!=='play'&&typeof b.key==='string'&&Object.hasOwn(options,b.key)&&options[b.key].includes(b.value))
      r.rules[b.key]=b.value
      r.version++
    }else if(b.op==='start'){
      check(i===0&&r.phase!=='play')
      check(ps.filter(online).length>=2,'Aguarde mais um jogador.')
      r.players=ps.filter(online)
      start(r)
      advance(r,0)
    }else{
      check(r.phase==='play'&&i===r.turn,'Aguarde sua vez.')
      if(b.op==='draw'){
        r.message=draw(r,p)
        advance(r)
      }else{
        check(b.op==='play')
        play(r,p,b)
      }
    }
  }
  const hand=p.hand.map(a=>({...a,targets:r.phase==='play'&&i===r.turn?[0,1].filter(j=>legal(r,a,j)):[]}))
  return {rules:r.rules,dir:r.dir,debt:r.debt,pile:r.pile,phase:r.phase,version:r.version,me:i,hand,tops:r.tops,turn:r.turn,message:r.message,
    seconds:Math.ceil((r.deadline-now)/1000),stock:(r.deck?.length||0)+(r.used?.length||0),
    players:r.players.map(x=>({name:x.name,count:x.hand.length,online:online(x)}))}
}
setInterval(()=>{
  for(const [code,r] of rooms)if(!r.players.some(p=>Date.now()-p.seen<1800000))rooms.delete(code)
},60000).unref()
createServer(async(req,res)=>{
  res.setHeader('Cache-Control','no-store')
  if(req.url==='/health')return res.end('ok')
  if(req.method==='GET'&&req.url.split('?')[0]==='/'){
    res.setHeader('Content-Type','text/html; charset=utf-8')
    return res.end(html)
  }
  if(req.method!=='POST'||req.url!='/api'||req.headers['content-type']!=='application/json')return res.writeHead(404).end()
  res.setHeader('Content-Type','application/json')
  try{
    let body=''
    for await(const chunk of req.setEncoding('utf8')){body+=chunk;check(body.length<2048)}
    res.end(JSON.stringify(action(JSON.parse(body))))
  }catch(e){res.writeHead(400).end(JSON.stringify({error:e instanceof TypeError||e instanceof SyntaxError?'Pedido inválido.':e.message}))}
}).listen(Number(process.env.PORT||3000),'0.0.0.0')
