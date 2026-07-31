import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Put,
  UploadedFile,
  UseInterceptors,
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import { CreateProjectDto } from "./dto/create-project.dto";
import { SaveCanvasDto } from "./dto/save-canvas.dto";
import { UpdateProjectDto } from "./dto/update-project.dto";
import { ProjectsService } from "./projects.service";

interface UploadedCover {
  buffer: Buffer;
  mimetype: string;
  size: number;
}

@Controller("projects")
export class ProjectsController {
  constructor(private readonly projects: ProjectsService) {}

  @Get()
  list() {
    return this.projects.list();
  }

  @Post()
  create(@Body() input: CreateProjectDto) {
    return this.projects.create(input);
  }

  @Get(":id")
  findOne(@Param("id") id: string) {
    return this.projects.findOne(id);
  }

  @Patch(":id")
  update(@Param("id") id: string, @Body() input: UpdateProjectDto) {
    return this.projects.update(id, input);
  }

  @Post(":id/cover")
  @UseInterceptors(
    FileInterceptor("cover", {
      limits: { fileSize: 2 * 1024 * 1024 },
    }),
  )
  updateCover(@Param("id") id: string, @UploadedFile() file?: UploadedCover) {
    if (!file || !file.mimetype.startsWith("image/")) {
      throw new BadRequestException("请选择不超过 2MB 的图片文件");
    }

    const coverUrl = `data:${file.mimetype};base64,${file.buffer.toString("base64")}`;
    return this.projects.updateCover(id, coverUrl);
  }

  @Delete(":id")
  remove(@Param("id") id: string) {
    return this.projects.remove(id);
  }

  @Get(":id/canvas")
  getCanvas(@Param("id") id: string) {
    return this.projects.getCanvas(id);
  }

  @Put(":id/canvas")
  saveCanvas(@Param("id") id: string, @Body() input: SaveCanvasDto) {
    return this.projects.saveCanvas(id, input);
  }
}
