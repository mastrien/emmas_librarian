import React from 'react';
import { Route } from 'react-router-dom';
import { ArticleScreen } from './screens/ArticleScreen';
import { PdfScreen } from './screens/PdfScreen';
import { ProjectScreen } from './screens/ProjectScreen';
import { ProjectsScreen } from './screens/ProjectsScreen';

/**
 * The routes of the library screens.
 *
 * @example <Routes>{libraryRoutes()}</Routes>
 */
export function libraryRoutes(): React.ReactElement[] {
  return [
    <Route key="projects" path="/projects" element={<ProjectsScreen />} />,
    <Route key="project" path="/projects/:projectId/:tab?" element={<ProjectScreen />} />,
    <Route key="article" path="/articles/:articleId" element={<ArticleScreen />} />,
    <Route key="pdf" path="/articles/:articleId/pdf" element={<PdfScreen />} />,
  ];
}
