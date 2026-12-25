import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { projectLink, projectLinkLabel, projects, skills, story } from '../src/content';
import { site } from '../src/content/site';

describe('conteúdo do portefólio', () => {
  it('tem projetos únicos e completos', () => {
    const ids = projects.map((project) => project.id);
    expect(new Set(ids).size).toBe(projects.length);

    for (const project of projects) {
      expect(project.title).not.toBe('');
      expect(project.summary).not.toBe('');
      if (project.id !== '01-charme') expect(project.role).not.toBe('');
      expect(project.stack.length).toBeGreaterThan(0);
      expect(['web', 'flutter', 'video']).toContain(project.type);
    }
  });

  it('liga cada competência a projetos existentes', () => {
    const ids = new Set(projects.map((project) => project.id));
    expect(skills.length).toBeGreaterThan(0);

    for (const skill of skills) {
      expect(skill.name).not.toBe('');
      expect(skill.level).toBeGreaterThanOrEqual(1);
      expect(skill.level).toBeLessThanOrEqual(5);
      expect(skill.projects.length).toBeGreaterThan(0);
      for (const projectId of skill.projects) {
        expect(ids.has(projectId)).toBe(true);
      }
    }
  });

  it('ordena o percurso cronologicamente e com os campos preenchidos', () => {
    const years = story.map((entry) => entry.year);
    expect(years).toEqual([...years].sort((a, b) => a - b));

    for (const entry of story) {
      expect(entry.title).not.toBe('');
      expect(entry.text).not.toBe('');
      expect(Number.isInteger(entry.year)).toBe(true);
    }
  });

  it('produz rótulos de ligação a partir do tipo de projeto', () => {
    const web = projects.find((project) => project.type === 'web')!;
    const flutter = projects.find((project) => project.type === 'flutter')!;
    const video = { ...web, url: undefined, demo: undefined, video: '/video/exemplo.mp4' };

    expect(projectLinkLabel(web)).toBe(new URL(web.url!).hostname.replace(/^www\./, ''));
    expect(projectLinkLabel(flutter)).toBe('Abrir demo');
    expect(projectLinkLabel(video)).toBe('Ver vídeo');

    const attend = projects.find((project) => project.id === 'attend')!;
    expect(projectLink(attend)).toBeUndefined();
    expect(projectLinkLabel(attend)).toBe(attend.role);
  });

  it('aponta as demos e posters para ficheiros presentes em public', () => {
    for (const project of projects) {
      if (project.demo) {
        expect(existsSync(resolve('public', project.demo.slice(1)))).toBe(true);
      }
      if (project.poster) {
        expect(existsSync(resolve('public', project.poster.slice(1)))).toBe(true);
      }
      if (project.logo) {
        expect(existsSync(resolve('public', project.logo.slice(1)))).toBe(true);
      }
      if (project.cover) {
        expect(existsSync(resolve('public', project.cover.slice(1)))).toBe(true);
      }
      if (project.shot) {
        expect(existsSync(resolve('public', project.shot.slice(1)))).toBe(true);
      }
    }
  });

  it('deriva as secções do site a partir do conteúdo real', () => {
    const mobileIds = site.mobile.projects.map((project) => project.id);
    const webIds = site.web.projects.map((project) => project.id);
    const expectedMobile = projects.filter((project) => project.type !== 'web').map((project) => project.id);
    const expectedWeb = projects.filter((project) => project.type === 'web').map((project) => project.id);

    expect(mobileIds).toEqual(expectedMobile);
    expect(webIds).toEqual(expectedWeb);
    expect(site.skills.list).toEqual(skills.map((skill) => skill.name));
    expect(site.mobile.projects.find((project) => project.id === 'g-bank')?.linkLabel).toBe('Abrir demo ↗');
    expect(site.web.projects[0]?.linkLabel).toBe('Abrir site ↗');
    expect(site.mobile.projects.find((project) => project.id === 'attend')).toBeUndefined();
    expect(site.web.projects.find((project) => project.id === 'attend')).toMatchObject({
      kind: 'Site & APP',
      url: undefined,
      linkLabel: undefined,
    });
    expect(site.contact.links.length).toBeGreaterThan(0);
  });
});
