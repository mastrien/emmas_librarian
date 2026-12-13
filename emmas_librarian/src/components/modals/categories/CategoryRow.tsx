import React, { useState } from 'react';
import { GripVertical, Pencil, Trash2 } from 'lucide-react';
import type { ProjectCategory } from '../../../types';
import { RowActionsButton } from '../../common/RowActionsButton';
import { categoryTypeName } from './categoryText';
import { CategoriesNotice } from './CategoriesNotice';
import type { DocumentDrag } from '../quickAccess/useDocumentDrag';

interface CategoryRowProps {
  category: ProjectCategory;
  /** Its place in the list, and the list's drag-and-drop (board 178). */
  index: number;
  drag: DocumentDrag;
  onEdit: () => void;
  onDelete: () => Promise<void>;
}

/**
 * One category as a line of the window (board 178): a grip to drag it, its name, its type as a badge and a "⋯" with
 * edit and delete. Delete asks inside the line before it happens.
 *
 * @example <CategoryRow category={category} index={0} drag={drag} onEdit={edit} onDelete={remove} />
 */
export const CategoryRow: React.FC<CategoryRowProps> = ({ category, index, drag, onEdit, onDelete }) => {
  const [asking, setAsking] = useState(false);
  if (asking) {
    const text = `Excluir "${category.name}"? Ela sai de todos os artigos deste projeto.`;
    const notice = { text, tone: 'ask' as const, confirmLabel: 'Excluir' };
    return <CategoriesNotice notice={notice} onDismiss={() => setAsking(false)} onConfirm={() => void onDelete()} />;
  }
  return (
    <div
      draggable
      className={`categories-row${drag.draggedIndex === index ? ' is-dragged' : ''}`}
      onDragStart={(e) => drag.startDrag(index, e)}
      onDragOver={(e) => drag.hoverItem(index, e)}
      onDrop={drag.drop}
      onDragEnd={drag.endDrag}
    >
      <span title="Segure para arrastar e reordenar" className="categories-row-grip">
        <GripVertical size={14} aria-hidden="true" />
      </span>
      <span className="categories-row-name">{category.name}</span>
      <span className="categories-type-chip">{categoryTypeName(category.type)}</span>
      <RowActionsButton
        label={`Ações de ${category.name}`}
        items={[
          { label: 'Editar', icon: <Pencil size={14} aria-hidden="true" />, onSelect: onEdit },
          {
            label: 'Excluir',
            icon: <Trash2 size={14} aria-hidden="true" />,
            onSelect: () => setAsking(true),
            danger: true,
          },
        ]}
      />
    </div>
  );
};
