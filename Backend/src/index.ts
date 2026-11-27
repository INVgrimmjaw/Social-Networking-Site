import app from './app';
import { env } from './config/env';

app.listen(env.port, (error) => {
  if (error) throw error;
  console.log(`Server is running on port ${env.port}`);
});
