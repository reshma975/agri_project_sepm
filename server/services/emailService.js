import nodemailer from 'nodemailer';
import tls from 'tls';

/**
 * Mask email address for security (e.g. reshmabonam@gmail.com -> r***m@gmail.com)
 */
export const maskEmail = (email) => {
  if (!email || !email.includes('@')) return '';
  const [local, domain] = email.split('@');
  if (local.length <= 2) {
    return `${local[0]}*@${domain}`;
  }
  const first = local[0];
  const last = local[local.length - 1];
  return `${first}${'*'.repeat(Math.min(local.length - 2, 4))}${last}@${domain}`;
};

/**
 * Checks if a Mailer-Daemon delivery failure bounce arrived in EMAIL_USER's inbox
 * for the target email address within waitMs.
 */
export const checkDeliveryBounce = (targetEmail, waitMs = 2000) => {
  const user = process.env.EMAIL_USER?.trim();
  const rawPass = process.env.EMAIL_PASS?.trim();
  const pass = rawPass?.replace(/\s+/g, '');

  if (!user || !pass || !targetEmail) {
    return Promise.resolve({ isBounced: false });
  }

  return new Promise((resolve) => {
    setTimeout(() => {
      let resolved = false;
      let socket;
      try {
        socket = tls.connect(993, 'imap.gmail.com', { rejectUnauthorized: false });
      } catch (err) {
        return resolve({ isBounced: false, error: err.message });
      }

      let tag = 0;
      let buffer = '';

      socket.setTimeout(3500);

      const finish = (result) => {
        if (resolved) return;
        resolved = true;
        try {
          socket.write(`A99 LOGOUT\r\n`);
          socket.end();
        } catch (_) {}
        resolve(result);
      };

      const send = (cmd) => {
        tag++;
        socket.write(`A${tag} ${cmd}\r\n`);
      };

      socket.on('data', (d) => {
        buffer += d.toString();
        const lines = buffer.split('\r\n');
        buffer = lines.pop();

        for (const l of lines) {
          if (l.includes('* OK')) {
            send(`LOGIN "${user}" "${pass}"`);
          } else if (l.includes('A1 OK')) {
            send('SELECT INBOX');
          } else if (l.includes('A2 OK')) {
            send('SEARCH FROM "mailer-daemon"');
          } else if (l.startsWith('* SEARCH')) {
            const ids = l.replace('* SEARCH', '').trim().split(/\s+/).filter(Boolean);
            if (ids.length > 0) {
              const lastId = ids[ids.length - 1];
              send(`FETCH ${lastId} (BODY[TEXT]<0.1000>)`);
            } else {
              finish({ isBounced: false });
            }
          } else if (
            l.toLowerCase().includes(targetEmail.toLowerCase()) ||
            l.includes('Address not found') ||
            l.includes("wasn't delivered") ||
            l.includes('5.1.1')
          ) {
            finish({ isBounced: true, details: l.trim() });
          } else if (l.includes(`A${tag} OK`) && tag >= 3) {
            finish({ isBounced: false });
          }
        }
      });

      socket.on('error', () => {
        finish({ isBounced: false });
      });

      socket.on('timeout', () => {
        socket.destroy();
        finish({ isBounced: false, timeout: true });
      });
    }, waitMs);
  });
};

/**
 * Create Gmail Transporter using Nodemailer
 */
export const getEmailTransporter = () => {
  const user = process.env.EMAIL_USER?.trim();
  const rawPass = process.env.EMAIL_PASS?.trim();

  if (!user || !rawPass) {
    return null;
  }

  const pass = rawPass.replace(/\s+/g, '');

  return nodemailer.createTransport({
    service: 'gmail',
    auth: {
      user,
      pass, // 16-character Google App Password (whitespace stripped)
    },
  });
};

/**
 * Send Password Reset OTP Email
 * @param {Object} options
 * @param {string} options.toEmail - Recipient email
 * @param {string} options.otp - 6-digit OTP code
 * @param {string} options.userName - User's name
 * @param {string} options.role - Role (FARMER, SHOPKEEPER, OFFICER)
 */
export const sendOtpEmail = async ({ toEmail, otp, userName = 'Farmer', role = 'FARMER' }) => {
  const emailUser = process.env.EMAIL_USER?.trim();
  const emailPass = process.env.EMAIL_PASS?.trim();
  const masked = maskEmail(toEmail);

  // Prominently log OTP to server console for testing and verification
  console.log('\n==================================================================');
  console.log('📧 [FARMSETU NODEMAILER OTP SERVICE]');
  console.log(`👤 Target User     : ${userName} (${role})`);
  console.log(`📬 Recipient Email : ${toEmail} (${masked})`);
  console.log(`🔑 Verification OTP: >>> ${otp} <<<`);
  console.log('⏰ Valid For       : 10 Minutes');
  console.log(
    `🌐 Email Status    : ${
      emailUser && emailPass
        ? `Configured with sender <${emailUser}> (Live Email Sending)`
        : 'Waiting for EMAIL_USER & EMAIL_PASS in server/.env (Test Mode)'
    }`
  );
  console.log('==================================================================\n');

  // If EMAIL_USER and EMAIL_PASS are not configured yet, return successful simulated response with dev OTP
  if (!emailUser || !emailPass) {
    return {
      success: true,
      deliveredViaEmail: false,
      message: `OTP generated and logged to console for testing. To receive real emails in your inbox, set EMAIL_USER and EMAIL_PASS in server/.env`,
      otp,
      email: toEmail,
      maskedEmail: masked,
    };
  }

  try {
    const transporter = getEmailTransporter();
    if (!transporter) {
      throw new Error('Could not initialize email transporter.');
    }

    const htmlContent = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <style>
        body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #030b0e; color: #e2e8f0; margin: 0; padding: 24px; }
        .card { max-width: 520px; margin: 0 auto; background: #06171c; border: 1px solid #14b8a6; border-radius: 20px; overflow: hidden; box-shadow: 0 10px 25px rgba(0,0,0,0.5); }
        .header { background: linear-gradient(135deg, #042f2e, #0d9488); padding: 24px; text-align: center; }
        .header h1 { color: #ffffff; margin: 0; font-size: 24px; font-weight: 800; }
        .header p { color: #ccfbf1; margin: 6px 0 0 0; font-size: 13px; }
        .content { padding: 30px 24px; }
        .greeting { font-size: 15px; color: #f1f5f9; margin-bottom: 14px; }
        .message { font-size: 13px; color: #94a3b8; line-height: 1.6; margin-bottom: 24px; }
        .otp-container { text-align: center; margin: 28px 0; }
        .otp-box { display: inline-block; background: #041217; border: 2px dashed #2dd4bf; border-radius: 14px; padding: 14px 28px; font-size: 32px; font-weight: 900; letter-spacing: 8px; color: #2dd4bf; font-family: 'Courier New', monospace; }
        .expiry { font-size: 12px; color: #f59e0b; margin-top: 10px; font-weight: 600; }
        .footer { border-top: 1px solid #0f2d35; padding: 20px 24px; font-size: 11px; color: #64748b; text-align: center; background: #030d10; }
      </style>
    </head>
    <body>
      <div class="card">
        <div class="header">
          <h1>🌱 FarmSetu</h1>
          <p>Secure Password Reset Verification</p>
        </div>
        <div class="content">
          <p class="greeting">Hello <strong>${userName}</strong>,</p>
          <p class="message">
            We received a request to reset the password for your FarmSetu <strong>${role}</strong> portal account. Use the one-time verification code (OTP) below to complete your password reset:
          </p>
          <div class="otp-container">
            <div class="otp-box">${otp}</div>
            <p class="expiry">⏱️ This code expires in 10 minutes</p>
          </div>
          <p class="message" style="margin-bottom: 0;">
            If you did not request a password reset, please ignore this email. Your password will remain unchanged and secure.
          </p>
        </div>
        <div class="footer">
          &copy; 2026 FarmSetu Platform • Agriculture, Market &amp; Officer Ecosystem.<br/>
          This is an automated security notification. Please do not reply.
        </div>
      </div>
    </body>
    </html>
    `;

    const mailOptions = {
      from: `"FarmSetu Security" <${emailUser}>`,
      to: toEmail,
      subject: `🌱 FarmSetu Password Reset OTP: ${otp}`,
      text: `Hello ${userName},\n\nYour FarmSetu (${role}) password reset verification code is: ${otp}\n\nThis OTP is valid for 10 minutes.\n\nIf you did not request this, please ignore this email.`,
      html: htmlContent,
    };

    const info = await transporter.sendMail(mailOptions);
    console.log(`✅ [Nodemailer] Email OTP successfully sent to ${toEmail}: messageId=${info.messageId}`);

    // Verify whether an immediate bounce was generated by Google Mailer-Daemon (e.g. non-existent email)
    const bounceCheck = await checkDeliveryBounce(toEmail, 2000);
    if (bounceCheck.isBounced) {
      console.warn(`❌ [Nodemailer] Recipient email ${toEmail} does not exist or bounced: ${bounceCheck.details || 'Address not found'}`);
      return {
        success: false,
        deliveredViaEmail: false,
        bounced: true,
        error: `The registered email address (${masked}) does not exist or is unable to receive mail.`,
        email: toEmail,
        maskedEmail: masked,
      };
    }

    return {
      success: true,
      deliveredViaEmail: true,
      messageId: info.messageId,
      otp,
      email: toEmail,
      maskedEmail: masked,
    };
  } catch (err) {
    console.error('❌ [Nodemailer] Error sending email OTP:', err.message);
    const isAuthError = err.code === 'EAUTH' || err.responseCode === 535;
    return {
      success: false,
      deliveredViaEmail: false,
      authError: isAuthError,
      error: err.message,
      otp,
      email: toEmail,
      maskedEmail: masked,
    };
  }
};
