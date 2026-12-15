import React, { useCallback } from 'react';
import { Navigate } from 'react-router-dom';
import { Await } from '../components';
import { useReader } from '../session/SessionContext';
import { useLoaded } from '../useLoaded';
import { currentProjectId } from './lastProject';

/**
 * Where a tab of the bottom bar leads: that part of the current project, or the project list when there is none.
 *
 * @example <Route path="/diary" element={<CurrentProjectRedirect tab="diary" />} />
 */
export const CurrentProjectRedirect: React.FC<{ tab: 'articles' | 'diary' }> = ({ tab }) => {
  const reader = useReader();
  const projects = useLoaded(useCallback(() => reader.listProjects(), [reader]));
  return (
    <Await loaded={projects}>
      {(list) => {
        const id = currentProjectId(list);
        return <Navigate to={id === null ? '/projects' : `/projects/${id}/${tab}`} replace />;
      }}
    </Await>
  );
};
