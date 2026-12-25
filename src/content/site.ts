import { projectKindLabel, projects, skills } from './index';

export type Project = {
  id: string;
  name: string;
  kind: string;
  desc: string;
  tags: string[];
  url?: string;
  linkLabel?: string;
};

function projectCard(project: (typeof projects)[number]): Project {
  const kind = projectKindLabel(project);
  const url = project.url ?? project.demo;
  return {
    id: project.id,
    name: project.title,
    kind,
    desc: project.summary,
    tags: project.stack,
    url,
    linkLabel: project.url ? 'Abrir site ↗' : project.demo ? 'Abrir demo ↗' : undefined,
  };
}

const mobileProjects = projects.filter((project) => project.type !== 'web').map(projectCard);
const webProjects = projects.filter((project) => project.type === 'web').map(projectCard);

export const site = {
  name: 'Airon',
  role: 'Developer · Mobile & Web',

about: {
    title: 'O que eu faço',
    body: [
      'Desenvolvo aplicações mobile e websites de ponta a ponta, do front-end à base de dados. Estudo Aplicações Móveis (TeSP) no UPCA e foco-me em transformar ideias em interfaces claras, rápidas e fáceis de usar.',
      'No mobile trabalho com Flutter e Kotlin; na web e no back-end lido com React, C# e SQL Server.',
      'Atualmente procuro um estágio em 2027 onde possa contribuir em produto real, ganhar rigor técnico e crescer com uma equipa.',
    ],
  },

  mobile: {
    title: 'Trabalhos mobile',
    intro: 'Apps que vão aparecer no ecrã do telemóvel.',
    projects: mobileProjects,
  },

  web: {
    title: 'Trabalhos web',
    intro: 'Sites que vão abrir no monitor.',
    projects: webProjects,
  },

  skills: {
    title: 'Competências',
    list: skills.map((skill) => skill.name),
  },

  contact: {
    title: 'Contato',
    links: [
      { label: 'Email', href: 'mailto:guimas.contact@gmail.com' },
      { label: 'GitHub', href: 'https://github.com/aironguimass' },
      { label: 'LinkedIn', href: 'https://www.linkedin.com/in/aironguimas/' },
    ],
  },
};
