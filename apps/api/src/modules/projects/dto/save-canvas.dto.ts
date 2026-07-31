import { IsArray, IsNumber, ValidateNested } from "class-validator";
import { Type } from "class-transformer";

class ViewportDto {
  @IsNumber()
  x: number;

  @IsNumber()
  y: number;

  @IsNumber()
  zoom: number;
}

export class SaveCanvasDto {
  @IsArray()
  nodes: unknown[];

  @IsArray()
  edges: unknown[];

  @ValidateNested()
  @Type(() => ViewportDto)
  viewport: ViewportDto;
}
