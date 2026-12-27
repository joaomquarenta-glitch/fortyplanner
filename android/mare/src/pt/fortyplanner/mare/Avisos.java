package pt.fortyplanner.mare;

import android.app.Notification;
import android.service.notification.NotificationListenerService;
import android.service.notification.StatusBarNotification;

/** Conta conversas por ler e chamadas não atendidas. Não olha para o que está escrito. */
public class Avisos extends NotificationListenerService {
    static volatile int conversas, chamadas;
    static volatile Runnable mudou;

    @Override public void onListenerConnected() { conta(); }
    @Override public void onListenerDisconnected() { conversas = chamadas = 0; avisa(); }
    @Override public void onNotificationPosted(StatusBarNotification s) { conta(); }
    @Override public void onNotificationRemoved(StatusBarNotification s) { conta(); }

    private void conta() {
        int a = 0, b = 0;
        try {
            for (StatusBarNotification s : getActiveNotifications()) {
                Notification n = s.getNotification();
                if ((n.flags & Notification.FLAG_GROUP_SUMMARY) != 0 || s.isOngoing()) continue;
                if (Notification.CATEGORY_MISSED_CALL.equals(n.category)) b++;
                else if (Notification.CATEGORY_MESSAGE.equals(n.category)) a++;
            }
        } catch (RuntimeException e) { return; }
        conversas = a; chamadas = b; avisa();
    }
    private void avisa() { Runnable r = mudou; if (r != null) r.run(); }
}
