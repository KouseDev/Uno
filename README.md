# Dupla

Jogo original de cartas em português para 2 a 6 pessoas no navegador.

## Jogar

Com Node.js 20 ou superior, execute `npm start` e abra http://localhost:3000. Digite seu apelido, crie uma sala e compartilhe o convite. Quando o grupo estiver pronto, o anfitrião inicia a partida.

Na rede local, abra pelo IP do computador que roda o servidor antes de copiar o convite. Para jogar pela internet, hospede o servidor Node e abra o endereço público. O link localhost só funciona no próprio computador.

## Regras

O anfitrião configura a sala antes de iniciar e pode mudar as regras na revanche. Por padrão, cada pessoa recebe 7 cartas e tem 45 segundos por turno. As opções são 5, 6, 7 ou 9 cartas e 20, 45, 60 ou 90 segundos.

Toque em uma carta e em uma das duas pilhas destacadas. Combine a cor, o número ou a ação. Comprar encerra o turno. Quem descartar a última carta vence imediatamente.

- **Soma 10** permite combinar dois números cuja soma seja 10.
- **Dupla** concede outra jogada ao igualar os números do topo.
- **Inverter** muda a ordem da mesa. Com dois jogadores, dá outra vez a quem jogou.
- **Bloquear** pula a próxima pessoa.
- **Trocar de cor** e **+4** permitem escolher uma cor para aquela pilha.
- **+2** e **+4** obrigam a próxima pessoa a comprar e perder a vez. Com acúmulo ativo, ela pode repassar a compra jogando uma carta de compra igual ou maior na mesma pilha. O tempo esgotado cobra a compra pendente automaticamente.

Soma 10, Dupla e acúmulo começam ligados e podem ser desativados separadamente.

Atualizar a mesma aba recupera a sessão. Após 30 segundos de ausência do anfitrião, outro jogador conectado assume. Na revanche entram os presentes.

## Hospedagem

Em um serviço web Node como Render, conecte a branch main, use `npm install` como comando de build e `npm start` para iniciar. O serviço usa PORT e oferece /health. Mantenha uma única instância. O GitHub Pages sozinho não executa o servidor.

As salas ficam na memória e desaparecem ao reiniciar o processo ou após 30 minutos sem atividade. Acesso por convite ou código, sem cadastro. Versão inicial para grupos de amigos.

## Testar

Execute `npm test`. O teste inicia um servidor temporário e simula uma partida com seis sessões independentes. Sem dependências externas.
