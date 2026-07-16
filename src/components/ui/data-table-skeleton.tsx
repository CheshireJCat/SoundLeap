/**
 * DataTableSkeleton - Loading skeleton for DataTable
 *
 * Displays placeholder effect while data is loading
 *
 * @example
 * ```tsx
 * if (loading) {
 *   return <DataTableSkeleton columnCount={5} rowCount={5} />;
 * }
 * ```
 */
import { Skeleton } from "@/components/ui/skeleton";

interface DataTableSkeletonProps {
  /** Number of columns */
  columnCount: number;
  /** Number of rows */
  rowCount?: number;
  /** Whether to show toolbar skeleton */
  showToolbar?: boolean;
}

export function DataTableSkeleton({
  columnCount,
  rowCount = 5,
  showToolbar = true,
}: DataTableSkeletonProps) {
  return (
    <div className="space-y-4">
      {/* Toolbar skeleton */}
      {showToolbar && (
        <div className="flex items-center justify-between">
          <div className="flex flex-1 items-center space-x-2">
            <Skeleton className="h-8 w-[250px]" />
            <Skeleton className="h-8 w-[100px]" />
          </div>
          <Skeleton className="h-8 w-[100px]" />
        </div>
      )}

      {/* Table skeleton */}
      <div className="rounded-md border">
        <div className="relative w-full overflow-auto">
          <table className="w-full caption-bottom text-sm">
            {/* Table header */}
            <thead className="[&_tr]:border-b">
              <tr className="border-b">
                {Array.from({ length: columnCount }).map((_, index) => (
                  <th
                    key={index}
                    className="h-12 px-4 text-left align-middle font-medium text-muted-foreground"
                  >
                    <Skeleton className="h-4 w-[80%]" />
                  </th>
                ))}
              </tr>
            </thead>

            {/* Table body */}
            <tbody className="[&_tr:last-child]:border-0">
              {Array.from({ length: rowCount }).map((_, rowIndex) => (
                <tr key={rowIndex} className="border-b transition-colors">
                  {Array.from({ length: columnCount }).map((_, colIndex) => (
                    <td key={colIndex} className="p-4 align-middle">
                      <Skeleton className="h-4 w-[80%]" />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Pagination skeleton */}
      <div className="flex items-center justify-between px-2">
        <Skeleton className="h-4 w-[200px]" />
        <div className="flex items-center space-x-2">
          <Skeleton className="h-8 w-[100px]" />
          <Skeleton className="h-8 w-[100px]" />
          <Skeleton className="h-8 w-[200px]" />
        </div>
      </div>
    </div>
  );
}
