package ps.papercli.app;

import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.drawable.Drawable;
import android.os.Bundle;
import androidx.appcompat.content.res.AppCompatResources;

public class DelegationService extends
        com.google.androidbrowserhelper.trusted.DelegationService {
    // The browser helper's BitmapFactory decoder only handles raster resources.
    @Override
    public Bundle onGetSmallIconBitmap() {
        Drawable icon = AppCompatResources.getDrawable(this, R.drawable.ic_notification_icon);
        if (icon == null) return new Bundle();
        Bitmap bitmap = Bitmap.createBitmap(icon.getIntrinsicWidth(), icon.getIntrinsicHeight(),
                Bitmap.Config.ARGB_8888);
        icon.setBounds(0, 0, bitmap.getWidth(), bitmap.getHeight());
        icon.draw(new Canvas(bitmap));
        Bundle result = new Bundle();
        result.putParcelable(KEY_SMALL_ICON_BITMAP, bitmap);
        return result;
    }
}
