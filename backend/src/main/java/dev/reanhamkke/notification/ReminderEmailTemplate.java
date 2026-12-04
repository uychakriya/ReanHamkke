package dev.reanhamkke.notification;

import org.springframework.web.util.HtmlUtils;

import java.util.List;
import java.util.stream.Collectors;

/**
 * The daily reminder email. Built for email clients, not browsers: table layout, inline styles,
 * no images (Gmail blocks SVG and can't reach localhost), web-safe fonts, ~560px wide.
 * Colours are the ReanHamkke brand palette (see frontend/app/globals.css).
 */
public final class ReminderEmailTemplate {
    private ReminderEmailTemplate() {}

    /** {@code logoSrc}: "cid:…" for real emails (inline attachment), or a data/https URL for previews. */
    public record Model(String name, String email, int streakDays, List<ReminderService.Item> items,
                        String appUrl, String unsubscribeUrl, String logoSrc) {}
    public record Rendered(String text, String html) {}

    // Brand palette
    private static final String INK = "#1f4f94";
    private static final String TEXT = "#3a4356";
    private static final String MUTED = "#5b6475";
    private static final String LINK = "#3470b0";
    private static final String SKY = "#c1e4f3";
    private static final String PALE = "#e3f1fb";
    private static final String PAGE = "#f3f8fc";
    private static final String CREAM = "#fff9e6";
    private static final String CREAM_LINE = "#f0dfa6";
    private static final String AMBER = "#7a4b00";
    private static final String FONT = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Helvetica Neue',Arial,'Apple SD Gothic Neo','Noto Sans KR',sans-serif";

    public static String subject(List<ReminderService.Item> items) {
        return items.size() == 1 ? items.get(0).title() + " · ReanHamkke"
                : items.size() + " things waiting in your Korean practice";
    }

    public static Rendered render(Model m) {
        return new Rendered(text(m), html(m));
    }

    private static String e(String s) {
        return HtmlUtils.htmlEscape(s == null ? "" : s);
    }

    private static String firstName(String name) {
        String n = name == null ? "" : name.trim();
        return n.isEmpty() ? "there" : n;
    }

    private static String text(Model m) {
        StringBuilder sb = new StringBuilder("Hi ").append(firstName(m.name())).append(",\n\n")
                .append("Here's what's waiting in your Korean practice today:\n\n");
        for (ReminderService.Item i : m.items()) {
            sb.append("• ").append(i.title()).append("\n  ").append(i.detail()).append("\n  ")
                    .append(i.cta()).append(": ").append(m.appUrl()).append(i.path()).append("\n\n");
        }
        if (m.streakDays() > 0) sb.append("You're on a ").append(m.streakDays()).append("-day streak. Keep it going!\n\n");
        sb.append("Continue learning: ").append(m.appUrl()).append("/dashboard\n\n")
                .append("—\nYou're getting this because email reminders are on for ").append(m.email()).append(".\n")
                .append("Unsubscribe: ").append(m.unsubscribeUrl()).append("\n")
                .append("Email settings: ").append(m.appUrl()).append("/profile\n");
        return sb.toString();
    }

    private static String itemRow(ReminderService.Item i, String appUrl, boolean last) {
        String border = last ? "" : "border-bottom:1px solid " + SKY + ";";
        return """
                <tr><td style="padding:16px 0;%s">
                  <table role="presentation" width="100%%" cellpadding="0" cellspacing="0" border="0"><tr>
                    <td width="48" valign="top" style="padding-right:14px">
                      <div style="width:44px;height:44px;line-height:44px;border-radius:12px;background:%s;color:%s;font-family:%s;font-size:13px;font-weight:700;text-align:center" lang="ko">%s</div>
                    </td>
                    <td valign="top" style="font-family:%s">
                      <div style="font-size:16px;line-height:22px;font-weight:700;color:%s">%s</div>
                      <div style="font-size:14px;line-height:20px;color:%s;padding-top:2px">%s</div>
                      <div style="padding-top:8px"><a href="%s" style="font-size:14px;font-weight:700;color:%s;text-decoration:none">%s&nbsp;&rarr;</a></div>
                    </td>
                  </tr></table>
                </td></tr>
                """.formatted(border, PALE, INK, FONT, e(i.mark()), FONT, INK, e(i.title()), MUTED, e(i.detail()),
                e(appUrl + i.path()), LINK, e(i.cta()));
    }

    private static String html(Model m) {
        List<ReminderService.Item> items = m.items();
        String rows = java.util.stream.IntStream.range(0, items.size())
                .mapToObj(i -> itemRow(items.get(i), m.appUrl(), i == items.size() - 1))
                .collect(Collectors.joining());
        String preheader = items.stream().map(ReminderService.Item::title).collect(Collectors.joining(" · "));
        String streak = m.streakDays() <= 0 ? "" : """
                <tr><td style="padding:0 32px 8px">
                  <div style="display:inline-block;background:%s;border:1px solid %s;border-radius:999px;padding:6px 14px;font-family:%s;font-size:13px;font-weight:700;color:%s">%d-day streak &middot; keep it going</div>
                </td></tr>
                """.formatted(CREAM, CREAM_LINE, FONT, AMBER, m.streakDays());

        return """
                <!doctype html>
                <html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
                <meta name="color-scheme" content="light"><title>ReanHamkke</title></head>
                <body style="margin:0;padding:0;background:%s">
                <div style="display:none;max-height:0;overflow:hidden;opacity:0">%s</div>
                <table role="presentation" width="100%%" cellpadding="0" cellspacing="0" border="0" style="background:%s">
                  <tr><td align="center" style="padding:32px 16px">
                    <table role="presentation" width="100%%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px">

                      <tr><td style="padding:0 4px 20px">
                        <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
                          <td style="padding-right:12px"><img src="%s" width="44" height="44" alt="ReanHamkke logo" style="display:block;width:44px;height:44px;border:0;outline:none;text-decoration:none"></td>
                          <td style="font-family:%s;font-size:19px;font-weight:700;color:%s">ReanHamkke</td>
                        </tr></table>
                      </td></tr>

                      <tr><td style="background:#ffffff;border:1px solid %s;border-radius:20px">
                        <table role="presentation" width="100%%" cellpadding="0" cellspacing="0" border="0">
                          <tr><td style="padding:32px 32px 6px;font-family:%s">
                            <div style="font-size:14px;color:%s">Hi %s,</div>
                            <h1 style="margin:6px 0 0;font-size:24px;line-height:31px;font-weight:700;color:%s">Your Korean practice for today</h1>
                            <p style="margin:8px 0 16px;font-size:15px;line-height:22px;color:%s">A few minutes now goes a long way. Here&rsquo;s what&rsquo;s waiting for you:</p>
                          </td></tr>
                          %s
                          <tr><td style="padding:0 32px">
                            <table role="presentation" width="100%%" cellpadding="0" cellspacing="0" border="0">%s</table>
                          </td></tr>
                          <tr><td style="padding:20px 32px 32px">
                            <a href="%s/dashboard" style="display:inline-block;background:%s;color:#ffffff;font-family:%s;font-size:15px;font-weight:700;text-decoration:none;padding:13px 26px;border-radius:999px">Continue learning</a>
                          </td></tr>
                        </table>
                      </td></tr>

                      <tr><td style="padding:20px 8px 0;font-family:%s;font-size:12px;line-height:18px;color:%s;text-align:center">
                        You&rsquo;re getting this because email reminders are on for %s.<br>
                        <a href="%s" style="color:%s;text-decoration:underline">Unsubscribe</a>
                        &nbsp;&middot;&nbsp;
                        <a href="%s/profile" style="color:%s;text-decoration:underline">Email settings</a>
                        <div style="padding-top:10px">ReanHamkke &middot; Korean lessons written by teachers</div>
                      </td></tr>

                    </table>
                  </td></tr>
                </table>
                </body></html>
                """.formatted(PAGE, e(preheader), PAGE,
                e(m.logoSrc()), FONT, INK,
                SKY, FONT, MUTED, e(firstName(m.name())), INK, TEXT,
                streak, rows,
                e(m.appUrl()), INK, FONT,
                FONT, MUTED, e(m.email()), e(m.unsubscribeUrl()), LINK, e(m.appUrl()), LINK);
    }
}
