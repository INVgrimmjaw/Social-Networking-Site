// What requireAuth puts on req.user once the access token checks out.
export interface IAuthUser {
  userId: string;
}

export type ToolExecutor  = (userId : string, args: any) => Promise<any>;
