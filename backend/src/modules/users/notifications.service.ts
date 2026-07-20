import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User } from '../../database/entities';

@Injectable()
export class NotificationsService {
  constructor(
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
  ) {}

  // Send a push notification simulating FCM
  async sendPushNotification(
    userId: string,
    title: string,
    body: string,
    data?: Record<string, any>,
  ): Promise<boolean> {
    const user = await this.userRepository.findOne({ where: { id: userId } });
    if (!user || !user.deviceToken) {
      console.log(`[FCM-Push] User ${userId} has no registered device token. Skipping notification.`);
      return false;
    }

    console.log('\n=================== FCM PUSH NOTIFICATION ===================');
    console.log(`To User:       ${user.fullName} (${user.email})`);
    console.log(`Device Token:  ${user.deviceToken}`);
    console.log(`Title:         ${title}`);
    console.log(`Body:          ${body}`);
    if (data) {
      console.log(`Payload Data:  ${JSON.stringify(data, null, 2)}`);
    }
    console.log('Status:        Simulated Success ✓');
    console.log('=============================================================\n');

    return true;
  }
}
