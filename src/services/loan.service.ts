import { ICreateLoanDTO } from '../dtos/loan.dto';
import { DomainError } from '../errors/domain.error';
import { Loan, LoanFilters, LoanRepository } from '../repositories/loan.repository';

export class LoanService {
  constructor(private readonly loanRepository: LoanRepository) {}

  public createLoan(input: ICreateLoanDTO): Promise<Loan> {
    if (!Number.isInteger(input.numeroPc) || input.numeroPc <= 0) {
      throw new DomainError(
        'VALIDATION_ERROR',
        'El número de PCs debe ser un entero positivo.'
      );
    }
    return this.loanRepository.create(input);
  }

  public getLoans(filters: LoanFilters = {}): Promise<Loan[]> {
    return this.loanRepository.findAll(filters);
  }

  public async getLoanDetail(id: string): Promise<Loan> {
    const loan = await this.loanRepository.findById(id);
    if (!loan) {
      throw new DomainError('NOT_FOUND', `No existe un préstamo con identificador ${id}.`);
    }
    return loan;
  }

  public async acceptLoan(id: string): Promise<Loan> {
    const updatedLoan = await this.loanRepository.updateStatus(
      id,
      'PENDIENTE_APROBACION',
      'APROBADO_Y_FIRMADO'
    );
    if (updatedLoan) {
      return updatedLoan;
    }

    const currentLoan = await this.loanRepository.findById(id);
    if (!currentLoan) {
      throw new DomainError('NOT_FOUND', `No existe un préstamo con identificador ${id}.`);
    }
    throw new DomainError('CONFLICT', 'El préstamo ya fue aceptado y no puede aceptarse nuevamente.');
  }
}
