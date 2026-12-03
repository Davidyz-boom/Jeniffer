import { prisma } from './db/prisma';
import { PrismaEquipmentRepository } from './repositories/prisma-equipment.repository';
import { PrismaIncidentRepository } from './repositories/prisma-incident.repository';
import { PrismaLoanRepository } from './repositories/prisma-loan.repository';
import { PrismaRoomRepository } from './repositories/prisma-room.repository';
import { PrismaUserRepository } from './repositories/prisma-user.repository';
import { AuthService } from './services/auth.service';
import { EquipmentService } from './services/equipment.service';
import { IncidentService } from './services/incident.service';
import { LoanService } from './services/loan.service';
import { RoomService } from './services/room.service';
import { UserService } from './services/user.service';

const loanRepository = new PrismaLoanRepository(prisma);
const userRepository = new PrismaUserRepository(prisma);
const roomRepository = new PrismaRoomRepository(prisma);
const equipmentRepository = new PrismaEquipmentRepository(prisma);
const incidentRepository = new PrismaIncidentRepository(prisma);

export const loanService = new LoanService(
  loanRepository,
  userRepository,
  roomRepository,
  equipmentRepository
);
export const userService = new UserService(userRepository);
export const roomService = new RoomService(
  roomRepository,
  equipmentRepository,
  userRepository,
  loanRepository
);
export const equipmentService = new EquipmentService(
  equipmentRepository,
  roomRepository,
  loanRepository,
  userRepository
);
export const authService = new AuthService(userRepository);
export const incidentService = new IncidentService(
  incidentRepository,
  equipmentRepository,
  userRepository
);
