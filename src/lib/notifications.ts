import { parseDateOnly } from '@/lib/dates';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

export async function registerForNotificationsAsync() {
  const { status: existingStatus } = await Notifications.getPermissionsAsync();
  let finalStatus = existingStatus;

  if (existingStatus !== 'granted') {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }

  if (finalStatus !== 'granted') {
    console.log('Notification permission not granted');
    return false;
  }

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'default',
      importance: Notifications.AndroidImportance.DEFAULT,
    });
  }

  return true;
}

// Schedule a local reminder for a subscription renewal (or a trial converting to paid).
// daysBefore defaults to 2 for regular renewals; pass 3 for trial-ending reminders,
// since those carry more consequence (a new charge starting) and deserve a bit more notice.
export async function scheduleRenewalReminder(
  subscriptionId: string,
  name: string,
  cost: number,
  nextChargeDate: string,
  daysBefore: number = 2
) {
  const chargeDate = parseDateOnly(nextChargeDate);
  const reminderDate = new Date(chargeDate);
  reminderDate.setDate(reminderDate.getDate() - daysBefore);
  reminderDate.setHours(10, 0, 0, 0); // 10am

  // Don't schedule reminders for dates in the past
  if (reminderDate.getTime() <= Date.now()) {
    return null;
  }

  const notificationId = await Notifications.scheduleNotificationAsync({
    content: {
      title: `${name} renews in ${daysBefore} days`,
      body: `$${cost.toFixed(2)} will be charged on ${chargeDate.toLocaleDateString('en-CA', {
        month: 'short',
        day: 'numeric',
      })}`,
      data: { subscriptionId },
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DATE,
      date: reminderDate,
    },
  });

  return notificationId;
}

export async function cancelReminder(notificationId: string) {
  await Notifications.cancelScheduledNotificationAsync(notificationId);
}

export async function sendTestNotification() {
  await Notifications.scheduleNotificationAsync({
    content: {
      title: 'Test notification 🎉',
      body: 'If you see this, scheduling works!',
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
      seconds: 5,
      repeats: false,
    },
  });
}

export async function listScheduledNotifications() {
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  console.log('Scheduled notifications:', JSON.stringify(scheduled, null, 2));
  return scheduled;
}