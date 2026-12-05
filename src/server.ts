// tem que ser o primeiro import pro db.ts já achar as variáveis do .env
import 'dotenv/config';
import app from './app';

// sem segredo não dá pra assinar o token do login com segurança, então nem sobe
if (!process.env.JWT_SECRET || process.env.JWT_SECRET.trim() === '') {
  console.error('JWT_SECRET não definido no .env. Veja o .env.example e o README (Configuração do .env).');
  process.exit(1);
}

const porta = process.env.PORT || 3000;

app.listen(porta, () => {
  console.log(`API rodando em http://localhost:${porta}`);
  console.log(`Documentação em http://localhost:${porta}/docs`);
});
