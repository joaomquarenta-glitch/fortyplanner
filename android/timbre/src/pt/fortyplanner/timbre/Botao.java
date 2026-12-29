package pt.fortyplanner.timbre;

import android.content.ComponentName;
import android.content.Context;
import android.service.quicksettings.Tile;
import android.service.quicksettings.TileService;

/** O botão no painel de definições rápidas do telemóvel. */
public final class Botao extends TileService {
    static void acerta(Context c) { try { requestListeningState(c, new ComponentName(c, Botao.class)); } catch (RuntimeException x) { /* ainda não está no painel */ } }
    @Override public void onStartListening() { pinta(new Gosto(this).ligado()); }
    @Override public void onClick() { boolean s = !new Gosto(this).ligado(); Motor.liga(this, s); pinta(s); }
    private void pinta(boolean s) { Tile t = getQsTile(); if (t == null) return; t.setState(s ? Tile.STATE_ACTIVE : Tile.STATE_INACTIVE); t.setSubtitle(s ? "Som melhorado" : "Desligado"); t.updateTile(); }
}
