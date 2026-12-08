import app from './app.js';
import { connectDB } from './config/db.js';
import { env } from './config/env.js';

const startServer = async () => {
  try {
    await connectDB();

    app.listen(env.PORT, () => {
      console.log('========================================================');
      console.log(`🚀 MarketMitra Backend running on port ${env.PORT}`);
      console.log(`🔗 API Base: http://localhost:${env.PORT}/api`);
      console.log(`🤖 AI Provider: ${env.LLM_PROVIDER.toUpperCase()} (Model: ${env.LLM_MODEL})`);
      console.log(`🔑 LLM Key Configured: ${env.LLM_API_KEY ? 'Yes' : 'No (Linguistic Simulator Active)'}`);
      console.log(`🎙️ Speech Key Configured: ${env.SPEECH_API_KEY ? 'Yes' : 'No (Audio config alert active)'}`);
      console.log('========================================================');
    });
  } catch (error) {
    console.error('Fatal server startup error:', error);
    process.exit(1);
  }
};

startServer();
