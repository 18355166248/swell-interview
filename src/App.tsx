import { useEffect, useRef, useState } from 'react';
import { HashRouter, Link, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { ActionIcon, Alert, AppShell, Box, Button, Divider, Drawer, Group, MantineProvider, NavLink, ScrollArea, Stack, Text, TextInput, Title, createTheme } from '@mantine/core';
import { Notifications } from '@mantine/notifications';
import { IconBook, IconBookmark, IconRefresh, IconSettings,
  IconBinaryTree, IconBrandHtml5, IconBrandCss3, IconBrandJavascript, IconBrandReact,
  IconBrandVue, IconBrandTypescript, IconTools, IconWorld, IconRobot,
  IconSearch, IconChevronRight, IconX, IconMenu2 } from '@tabler/icons-react';
import { useHotkeys } from '@mantine/hooks';
import { topics, type Topic } from './domain/model';
import { useStore, type StudyStore } from './domain/useStore';
import { Library } from './pages/Library';
import { Review } from './pages/Review';
import { Settings } from './pages/Settings';
import { reviewScope } from './domain/questionFilters';
import { questions, getQuestionSearchText } from './data';
// Pages 作为刷题入口；既有桌面、手机和普通 Web 构建沿用 React 首页。
const homePath = import.meta.env.VITE_ALGORITHM_HOME === 'true' ? '/learn/算法刷题' : '/learn/React';
const topicIcons: Record<Topic, typeof IconBook> = {
  算法刷题: IconBinaryTree, HTML: IconBrandHtml5, CSS: IconBrandCss3, JavaScript: IconBrandJavascript,
  React: IconBrandReact, Vue: IconBrandVue, TypeScript: IconBrandTypescript,
  工程化: IconTools, 网络与浏览器: IconWorld, 'Agent 工程': IconRobot,
};
const brandIcon = <img className="brand-icon" src="./icons/apple-touch-icon.png" width={34} height={34} alt="" />;
const destinations = [
  { label: '学习题库', path: '/learn/React', root: '/learn', icon: IconBook },
  { label: '我的收藏', path: '/favorites', root: '/favorites', icon: IconBookmark },
  { label: '复习', path: '/review', root: '/review', icon: IconRefresh },
  { label: '设置', path: '/settings', root: '/settings', icon: IconSettings },
];
function Shell({ study }: { study: StudyStore }) {
  const location = useLocation();
  const navigate = useNavigate();
  const [drawer, setDrawer] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [learningPath, setLearningPath] = useState(homePath);
  const [favoritesPath, setFavoritesPath] = useState('/favorites');
  const [reviewPath, setReviewPath] = useState('/review');
  // 本次会话返回学习时续读原专题、筛选与题号，不强制跳回 React。
  useEffect(() => {
    const path = location.pathname + location.search;
    if (location.pathname.startsWith('/learn/')) setLearningPath(path);
    if (location.pathname === '/favorites') setFavoritesPath(path);
    if (location.pathname === '/review') setReviewPath(path);
  }, [location.pathname, location.search]);
  const activeReview = study.reviewSessions[reviewScope(new URLSearchParams(reviewPath.split('?')[1]))];
  // 未完成的练习从主导航续接；完成后“复习”恢复为普通待复习入口。
  function destinationPath(d: typeof destinations[number]) {
    if (d.root === '/learn') return learningPath;
    if (d.root === '/favorites') return favoritesPath;
    if (d.root === '/review' && activeReview?.queue.length && !activeReview.completed) return reviewPath;
    return d.path;
  }
  const main = useRef<HTMLElement>(null);
  const input = useRef<HTMLInputElement>(null);
  useHotkeys([['mod+k', () => setSearchOpen(true)]]);
  // 路由用 hash，确保 Electron file:// 与移动原生壳无需服务器重写规则。
  useEffect(() => { setDrawer(false); main.current?.scrollTo(0, 0); window.scrollTo(0, 0); }, [location.pathname]);
  const topic = decodeURIComponent(location.pathname.split('/')[2] ?? 'React');
  const isLibrary = location.pathname.startsWith('/learn');
  const favoritesRoute = location.pathname.startsWith('/favorites');
  const matches = search.trim() ? questions.filter(q => getQuestionSearchText(q).includes(search.trim().toLowerCase())) : [];
  const navigation = <>
    <Group gap="xs" className="brand">{brandIcon}<Title order={4}>面试拾光</Title></Group>
    <Button className="search-trigger" variant="default" justify="space-between" leftSection={<IconSearch size={16} />} rightSection={<kbd>⌘ K</kbd>} onClick={() => setSearchOpen(true)}>搜索题目</Button>
    <Stack gap={2} mt="md">{destinations.map(d => <NavLink key={d.root} component={Link} to={destinationPath(d)} label={d.label} leftSection={<d.icon size={19} stroke={1.65} />} active={location.pathname.startsWith(d.root)} className="primary-nav" />)}</Stack>
    <Divider my="md" />
    <Stack gap="sm">
      {topics.map(section => (
        <Box key={section.group}>
          <Text className="nav-group">{section.group}</Text>
          <Stack gap={2}>
            {section.items.map(item => {
              const Icon = topicIcons[item];
              return <NavLink key={item} component={Link} to={`/learn/${item}`} label={item}
                leftSection={<Icon size={18} stroke={1.7} />} active={isLibrary && topic === item} className="topic-nav" />;
            })}
          </Stack>
        </Box>
      ))}
    </Stack>
  </>;
  return <AppShell navbar={{ width: 252, breakpoint: 'sm', collapsed: { mobile: true } }} padding={0}>
    <AppShell.Navbar visibleFrom="sm" className="sidebar"><ScrollArea h="100%" scrollbarSize={4}><Box p="sm">{navigation}</Box></ScrollArea></AppShell.Navbar>
    <AppShell.Main ref={main}><Box hiddenFrom="sm" className="mobile-header"><Group justify="space-between" gap="xs" wrap="nowrap"><Group gap={6} wrap="nowrap" style={{ minWidth: 0 }}>{brandIcon}<Text fw={600} size="sm" truncate>{isLibrary ? topic : favoritesRoute ? '我的收藏' : location.pathname.startsWith('/review') ? '复习' : '设置'}</Text></Group><Group gap={2} wrap="nowrap"><ActionIcon variant="subtle" color="gray" aria-label="搜索题目" onClick={() => setSearchOpen(true)}><IconSearch size={18} /></ActionIcon><ActionIcon variant="subtle" color="gray" aria-label="专题目录" onClick={() => setDrawer(true)}><IconMenu2 size={19} /></ActionIcon></Group></Group></Box>
      <Box className="page-content" style={{ '--reading-size': `${study.store.settings.fontSize}px` } as React.CSSProperties}>
        {study.error ? <Alert title="记录暂未保存" color="orange" mb="md">{study.error}</Alert> : null}
        <Routes><Route path="/learn/:topic" element={<Library key={location.pathname} study={study} />} /><Route path="/favorites" element={<Library key="favorites" study={study} favorites />} /><Route path="/review" element={<Review key={location.search} study={study} returnTo={learningPath} />} /><Route path="/settings" element={<Settings study={study} />} /><Route path="*" element={<Navigate to={homePath} replace />} /></Routes>
      </Box>
      <Box hiddenFrom="sm" className="mobile-tabs"><Group gap={2} grow>{destinations.map(d => <Button key={d.root} component={Link} to={destinationPath(d)} variant={location.pathname.startsWith(d.root) ? 'light' : 'subtle'} color={location.pathname.startsWith(d.root) ? undefined : 'gray'} className="mobile-tab"><Stack gap={1} align="center"><d.icon size={18} /><Text size="xs">{d.label === '学习题库' ? '学习' : d.label === '我的收藏' ? '收藏' : d.label}</Text></Stack></Button>)}</Group></Box>
    </AppShell.Main>
    <Drawer opened={drawer} onClose={() => setDrawer(false)} title="专题目录" size={280}><Box>{navigation}</Box></Drawer>
    <Drawer opened={searchOpen} onClose={() => setSearchOpen(false)} title="搜索知识点" position="right" size="md" onTransitionEnd={() => input.current?.focus()}>
      <TextInput ref={input} placeholder="输入题目、分类或知识点" aria-label="全局搜索" value={search} onChange={e => setSearch(e.currentTarget.value)} onKeyDown={e => { if (e.key === 'Enter' && !e.nativeEvent.isComposing && matches[0]) { navigate(`/learn/${matches[0].topic}?question=${matches[0].id}`); setSearchOpen(false); } }} leftSection={<IconSearch size={17} />} rightSection={search ? <ActionIcon variant="subtle" aria-label="清空搜索" onClick={() => setSearch('')}><IconX size={15} /></ActionIcon> : null} />
      <Stack gap="xs" mt="lg">{search.trim() && matches.length > 0 ? <Text size="xs" c="dimmed" aria-live="polite">{matches.length} 道题 · 回车打开首项</Text> : null}{matches.map(q => <NavLink component="button" type="button" key={q.id} label={q.title} description={q.topic} rightSection={<IconChevronRight size={16} />} onClick={() => { navigate(`/learn/${q.topic}?question=${q.id}`); setSearchOpen(false); }} />)}{search && !matches.length ? <Text c="dimmed" ta="center" py="xl">没有找到题目，换个关键词试试。</Text> : !search ? <Text c="dimmed" size="sm">试试搜索“闭包”“React”或“缓存”。</Text> : null}</Stack>
    </Drawer>
  </AppShell>;
}
export function App() {
  const study = useStore();
  const theme = createTheme({ primaryColor: study.store.settings.color, primaryShade: 6, defaultRadius: 'sm', fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif', headings: { fontWeight: '700' }, black: '#1b2438', cursorType: 'pointer' });
  return <MantineProvider theme={theme} forceColorScheme={study.store.settings.scheme === 'auto' ? undefined : study.store.settings.scheme} defaultColorScheme="auto"><Notifications position="bottom-right" /><HashRouter><Shell study={study} /></HashRouter></MantineProvider>;
}
