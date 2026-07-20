import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Job } from 'bullmq';
import { ValidationService } from './validation.service';

@Processor('ai-validation')
export class ValidationProcessor extends WorkerHost {
  constructor(private readonly validationService: ValidationService) {
    super();
  }

  async process(job: Job<any, any, string>): Promise<any> {
    console.log(`[AI-Validation] Worker processing job ${job.id} of type ${job.name}`);
    if (job.name === 'validate-inspection') {
      const { recordId } = job.data;
      await this.validationService.validateInspection(recordId);
    }
    return { success: true };
  }
}
