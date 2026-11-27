import cookieParser from 'cookie-parser';
import express from 'express';
import { errorHandler, notFound } from './middlewares/error.middleware';
import routes from './routes';

const app = express();

app.use(express.json());
app.use(cookieParser());

app.use('/api', routes);

app.use(notFound);
app.use(errorHandler);

export default app;
