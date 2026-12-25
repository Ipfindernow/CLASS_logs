import {
  DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors, type DragEndEvent,
} from '@dnd-kit/core'
import { SortableContext, arrayMove, rectSortingStrategy, sortableKeyboardCoordinates, useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { ArrowDown, ArrowUp, GripVertical, Trash2 } from 'lucide-react'
import type { LessonImage } from '../../types'
import { useAction } from '../../hooks/queries'
import { setImageCategory } from '../../api/data'
import { ImageCategorySelector } from '../scanner/ImageCategorySelector'

interface PageProps {
  image: LessonImage; url?: string; index: number; total: number; arranging: boolean
  onOpen: () => void; onDelete: () => void; onMove: (to: number) => void
}

function Page({ image, url, index, total, arranging, onOpen, onDelete, onMove }: PageProps) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } =
    useSortable({ id: image.id, disabled: !arranging })
  const recategorize = useAction(setImageCategory)
  return (
    <li ref={setNodeRef} style={{ transform: CSS.Translate.toString(transform), transition }}
      className={`card overflow-hidden ${isDragging ? 'relative z-10 shadow-lift' : ''}`}>
      <button type="button" onClick={arranging ? undefined : onOpen} className="block w-full bg-stone-100"
        aria-label={`Open page ${index + 1}`}>
        {url ? (
          <img src={url} alt={`Page ${index + 1}: ${image.file_name}`} loading="lazy" draggable={false}
            className={arranging ? 'aspect-[3/4] w-full object-cover' : 'min-h-40 w-full'} />
        ) : <div className="skeleton aspect-[3/4] w-full rounded-none" />}
      </button>
      <div className="flex items-center justify-between border-t border-line pl-3">
        <span className="text-xs font-medium text-muted">{arranging ? index + 1 : `Page ${index + 1} of ${total}`}</span>
        {!arranging && <span className="ml-auto w-28"><ImageCategorySelector label={`Category of page ${index + 1}`} value={image.category} onChange={(category) => recategorize.mutate({ id: image.id, category })} /></span>}
        {arranging ? (
          <span className="flex">
            <button className="icon-btn" disabled={index === 0} onClick={() => onMove(index - 1)} aria-label={`Move page ${index + 1} earlier`}><ArrowUp className="size-4" /></button>
            <button className="icon-btn" disabled={index === total - 1} onClick={() => onMove(index + 1)} aria-label={`Move page ${index + 1} later`}><ArrowDown className="size-4" /></button>
            <button ref={setActivatorNodeRef} {...attributes} {...listeners} className="icon-btn cursor-grab touch-none" aria-label={`Drag page ${index + 1}`}>
              <GripVertical className="size-4" />
            </button>
          </span>
        ) : (
          <button className="icon-btn hover:text-red-600" onClick={onDelete} aria-label={`Delete page ${index + 1}`}><Trash2 className="size-4" /></button>
        )}
      </div>
    </li>
  )
}

export function PhotoPages({ images, urls, arranging, onReorder, onOpen, onDelete }: {
  images: LessonImage[]; urls?: Record<string, string>; arranging: boolean
  onReorder: (images: LessonImage[]) => void; onOpen: (index: number) => void; onDelete: (image: LessonImage) => void
}) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )
  const move = (from: number, to: number) => onReorder(arrayMove(images, from, to))
  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (over && active.id !== over.id)
      move(images.findIndex((i) => i.id === active.id), images.findIndex((i) => i.id === over.id))
  }
  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
      <SortableContext items={images.map((i) => i.id)} strategy={rectSortingStrategy}>
        <ol className={arranging ? 'grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4' : 'mx-auto max-w-3xl space-y-6'}>
          {images.map((image, index) => (
            <Page key={image.id} image={image} url={urls?.[image.storage_path]} index={index} total={images.length}
              arranging={arranging} onOpen={() => onOpen(index)} onDelete={() => onDelete(image)}
              onMove={(to) => move(index, to)} />
          ))}
        </ol>
      </SortableContext>
    </DndContext>
  )
}
