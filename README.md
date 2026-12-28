# Dupla

Jogo original de cartas em português para 2 a 6 pessoas no navegador.

## Jogar

Com Node.js 20 ou superior, execute `npm start` e abra http://localhost:3000. Digite seu apelido, crie uma sala e compartilhe o convite. Quando o grupo estiver pronto, o anfitrião inicia a partida.

Na rede local, abra pelo IP do computador que roda o servidor antes de copiar o convite. Para jogar pela internet, hospede o servidor Node e abra o endereço público. O link localhost só funciona no próprio computador.

## Regras

Cada jogador recebe seis cartas. Toque em uma carta e em uma das duas pilhas. A carta pode ter a mesma cor, o mesmo número ou somar 10 com o topo. Igualar os dois números da mesa dá outra jogada. Comprar encerra o turno. Quem esvaziar a mão primeiro vence.

Cada turno dura 45 segundos. Atualizar a mesma aba recupera a sessão. Após 30 segundos de ausência do anfitrião, outro jogador conectado assume. Na revanche entram os presentes.

## Hospedagem

Em um serviço web Node como Render, conecte a branch main, use `npm install` como comando de build e `npm start` para iniciar. O serviço usa PORT e oferece /health. Mantenha uma única instância. O GitHub Pages sozinho não executa o servidor.

As salas ficam na memória e desaparecem ao reiniciar o processo ou após 30 minutos sem atividade. Acesso por convite ou código, sem cadastro. Versão inicial para grupos de amigos.

## Testar

Execute `npm test`. O teste inicia um servidor temporário e simula uma partida com seis sessões independentes. Sem dependências externas.
