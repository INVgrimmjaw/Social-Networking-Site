import { Request, Response } from 'express';
import { db } from '../prisma/db.js';

export const registeruser = async (req : Request, res : Response) => {
  const { name, email, password } = req.body;
  try {
    const existingUser = await db.user.findUnique({
      where: { email },
    });
    if (existingUser) {
      return res.status(400).json({ message: 'User already exists' });
    }
    const newUser = await db.user.create({
      data: { name : name, email: email, password: password },
    });
    res.status(201).json({ message: 'User created successfully', user: newUser });
  } catch (error) {
    console.error('Error creating user:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
};
