import { Prisma, PrismaClient, User } from '@prisma/client';
import defaultPrisma from '../../config/database';
import { ERRORS } from '../../errors';
import { CreateUserInput, UserEntity, UserRole } from './user.types';

export interface IUserRepository {
  findById(id: string): Promise<UserEntity | null>;
  findByEmail(email: string): Promise<UserEntity | null>;
  create(data: CreateUserInput): Promise<UserEntity>;
}

function mapPrismaUser(record: User): UserEntity {
  return {
    id: record.id,
    name: record.name,
    email: record.email,
    passwordHash: record.passwordHash,
    role: record.role as UserRole,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  };
}

export class PrismaUserRepository implements IUserRepository {
  constructor(private readonly prisma: PrismaClient = defaultPrisma) {}

  async findById(id: string): Promise<UserEntity | null> {
    const record = await this.prisma.user.findUnique({
      where: { id },
    });

    return record ? mapPrismaUser(record) : null;
  }

  async findByEmail(email: string): Promise<UserEntity | null> {
    const normalizedEmail = email.trim().toLowerCase();
    const record = await this.prisma.user.findFirst({
      where: {
        email: {
          equals: normalizedEmail,
          mode: 'insensitive',
        },
      },
    });

    return record ? mapPrismaUser(record) : null;
  }

  async create(data: CreateUserInput): Promise<UserEntity> {
    try {
      const record = await this.prisma.user.create({
        data: {
          name: data.name,
          email: data.email,
          passwordHash: data.passwordHash,
          role: data.role,
        },
      });
      return mapPrismaUser(record);
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw ERRORS.EMAIL_ALREADY_EXISTS;
      }
      throw error;
    }
  }
}
