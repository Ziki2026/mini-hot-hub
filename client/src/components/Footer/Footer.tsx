import styles from './Footer.module.css';

const COMPLIANCE_LINES = [
  '本项目为学习项目，仅供非商用，不作任何商业用途。',
  '热搜数据来源于微博、知乎、B 站等平台的公开页面或接口，标题与链接版权归各原平台所有。',
  '本项目不收集、存储访客个人隐私信息；请合理使用，遵守各平台服务条款与 robots 协议。',
] as const;

export function Footer() {
  const githubUrl = import.meta.env.VITE_GITHUB_REPO_URL;

  return (
    <footer className={styles.footer}>
      <ul className={styles.list}>
        {COMPLIANCE_LINES.map((text) => (
          <li key={text} className={styles.line}>
            {text}
          </li>
        ))}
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
