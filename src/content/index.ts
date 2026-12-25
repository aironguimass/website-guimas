import projectsData from './projects.json';
import skillsData from './skills.json';
import storyData from './story.json';

export type ProjectType = 'web' | 'flutter' | 'video';

export type Project = {
  id: string;
  title: string;
  type: ProjectType;
  kind?: string;
  url?: string;
  demo?: string;
  video?: string;
  poster?: string;
  logo?: string;
  cover?: string;
  coverFit?: 'cover' | 'contain';
  shot?: string;
  stack: string[];
  summary: string;
  role: string;
};

export type Skill = {
  name: string;
  level: number;
  projects: string[];
};

export type StoryEntry = {
  title: string;
  text: string;
  year: number;
};

export const projects = projectsData as Project[];
export const skills = skillsData as Skill[];
export const story = storyData as StoryEntry[];

export function projectKindLabel(project: Project) {
  if (project.kind) return project.kind;
  if (project.type === 'web') return 'Site';
  if (project.type === 'flutter') return 'App';
  return 'Vídeo';
}

export function projectLink(project: Project) {
  return project.url ?? project.demo ?? project.video;
}

export function projectLinkLabel(project: Project) {
  if (project.url) return new URL(project.url).hostname.replace(/^www\./, '');
  if (project.demo) return 'Abrir demo';
  if (project.video) return 'Ver vídeo';
  return project.role;
}
