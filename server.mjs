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
function start(r){
  const deck=shuffle(Array.from({length:72},(_,id)=>({id,c:Math.floor(id/9)%4,n:id%9+1})))
  for(const p of r.players)p.hand=deck.splice(0,6)
  Object.assign(r,{deck,tops:deck.splice(0,2),used:[],phase:'play',turn:randomInt(r.players.length),message:'Escolha uma carta e depois uma pilha.'})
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
    r.message=r.players[r.turn].name+' perdeu a vez por tempo.'
    advance(r)
  }
}
function advance(r,again=false){
  if(!again)r.turn=(r.turn+1)%r.players.length
  r.deadline=Date.now()+45000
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
      r={players:[],phase:'wait',version:0}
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
        r.turn=current===p?i%ps.length:ps.indexOf(current)
        r.message=p.name+' saiu.'
        if(current===p)advance(r,true)
      }
    }
    r.version++
    return {}
  }
  if(b.op!=='state'){
    check(b.version===r.version,'A mesa mudou. Tente novamente.')
    if(b.op==='start'){
      check(i===0&&r.phase!=='play')
      r.players=ps.filter(online)
      check(r.players.length>=2,'Aguarde mais um jogador.')
      start(r)
      advance(r,true)
    }else{
      check(r.phase==='play'&&i===r.turn,'Aguarde sua vez.')
      let again=false
      if(b.op==='draw'){
        if(!r.deck.length)r.deck=shuffle(r.used.splice(0))
        const card=r.deck.pop()
        if(card)p.hand.push(card)
        r.message=p.name+(card?' comprou uma carta.':' passou.')
      }else{
        check(b.op==='play'&&[0,1].includes(b.pile))
        const card=p.hand.find(x=>x.id===b.id),top=r.tops[b.pile]
        check(card&&(card.c===top.c||card.n===top.n||card.n+top.n===10))
        p.hand.splice(p.hand.indexOf(card),1)
        r.used.push(top)
        r.tops[b.pile]=card
        again=r.tops[0].n===r.tops[1].n
        r.message=p.name+' jogou '+card.n+(again?' • Dupla! Joga de novo.':'.')
        if(!p.hand.length){r.phase='end';r.message=p.name+' venceu!'}
      }
      advance(r,again)
    }
  }
  return {phase:r.phase,version:r.version,me:i,hand:p.hand,tops:r.tops,turn:r.turn,message:r.message,
    seconds:Math.ceil((r.deadline-now)/1000),stock:r.deck?.length||r.used?.length,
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
