import { Loader2 } from "lucide-react";
import type React from "react";

interface ILoadingProps {
  className?: string;
  containerClassName?: string; // 外部容器的className
}

const Loading: React.FC<ILoadingProps> = (props) => {
  const { containerClassName = "" } = props;

  return (
    <div className={`flex justify-center items-center ${containerClassName}`}>
      <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
    </div>
  );
};

export default Loading;
