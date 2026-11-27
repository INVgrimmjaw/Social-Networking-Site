export interface IUser {
  id: string;
  name: string;
  email: string;
}

export interface IJwtPayload {
  id: string;
  name: string;
  email: string;
}

export type ToolExecutor  = (userId : string, args: any) => Promise<any>;