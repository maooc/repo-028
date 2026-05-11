import { Request } from 'express';

export interface RequestWithUser extends Request {
  user: {
    id: number;
    username: string;
    name: string;
    role: {
      id: number;
      code: string;
      name: string;
    };
  };
}
