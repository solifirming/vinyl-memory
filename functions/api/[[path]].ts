import { handleApiRequest, type WorkerApiEnv } from '../lib/router';

export const onRequest: PagesFunction<WorkerApiEnv> = async (context) => {
  return handleApiRequest(context.request, context.env);
};
