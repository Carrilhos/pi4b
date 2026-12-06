import express from 'express';
import swaggerUi from 'swagger-ui-express';
import sessaoRoutes from './routes/sessao.routes';
import inscricaoRoutes from './routes/inscricao.routes';
import academicoRoutes from './routes/academico.routes';
import alunoRoutes from './routes/aluno.routes';
import monitorRoutes from './routes/monitor.routes';
import avaliacaoRoutes from './routes/avaliacao.routes';
import authRoutes from './routes/auth.routes';
import { especificacao } from './swagger';
import { ErroNegocio, tratarErros } from './erros';

const app = express();

app.use(express.json());

app.use(authRoutes);
app.use(sessaoRoutes);
app.use(inscricaoRoutes);
app.use(academicoRoutes);
app.use(alunoRoutes);
app.use(monitorRoutes);
app.use(avaliacaoRoutes);

// swagger
app.get('/docs.json', (req, res) => {
  res.json(especificacao);
});
app.use('/docs', swaggerUi.serve, swaggerUi.setup(especificacao));

// nenhuma rota acima atendeu: 404 no formato padrão de erro
app.use((req, res, next) => {
  next(new ErroNegocio(404, 'ROTA_NAO_ENCONTRADA', `Rota ${req.method} ${req.path} não encontrada.`));
});

// tem que ficar por último
app.use(tratarErros);

export default app;