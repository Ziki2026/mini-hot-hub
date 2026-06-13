import styles from './Footer.module.css';

const DEFAULT_CACHE_TTL_MINUTES = 10;
const DEFAULT_CONTACT_EMAIL = 'info@normestar.net';

function getCacheTtlMinutes(): number {
  const raw = import.meta.env.VITE_CACHE_TTL_MINUTES;
  const parsed = raw != null ? Number(raw) : NaN;
  return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : DEFAULT_CACHE_TTL_MINUTES;
}

function getContactEmail(): string {
  const email = import.meta.env.VITE_CONTACT_EMAIL?.trim();
  return email || DEFAULT_CONTACT_EMAIL;
}

export function Footer() {
  const githubUrl = import.meta.env.VITE_GITHUB_REPO_URL;
  const cacheTtlMinutes = getCacheTtlMinutes();
  const contactEmail = getContactEmail();

  const complianceLines = [
    '本站为个人学习项目，仅供学习交流，不作任何商业用途。',
    '数据来源于微博、知乎、B 站等平台的公开信息，非各平台官方发布。',
    `榜单数据约每 ${cacheTtlMinutes} 分钟更新一次（与服务端缓存周期一致）。`,
  ] as const;

  return (
    <footer className={styles.footer}>
      <ul className={styles.list}>
        {complianceLines.map((text) => (
          <li key={text} className={styles.line}>
            {text}
          </li>
        ))}
        <li className={styles.line}>
          如有侵权或违规内容，请联系：
          <a className={styles.link} href={`mailto:${contactEmail}`}>
            {contactEmail}
          </a>
        </li>
        {githubUrl && (
          <li className={styles.line}>
            <a
              className={styles.link}
              href={githubUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              查看 GitHub 开源仓库
            </a>
          </li>
        )}
      </ul>
    </footer>
  );
}
