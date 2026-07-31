import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  UploadedFile,
  UseInterceptors,
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import { AssetsService } from "./assets.service";
import { PurgeNodeAssetsDto } from "./dto/purge-node-assets.dto";

interface UploadedAssetFile {
  buffer: Buffer;
  mimetype: string;
  originalname: string;
  size: number;
}

@Controller("projects/:projectId/assets")
export class AssetsController {
  constructor(private readonly assets: AssetsService) {}

  @Get()
  list(@Param("projectId") projectId: string) {
    return this.assets.list(projectId);
  }

  @Post()
  @UseInterceptors(
    FileInterceptor("file", {
      limits: { fileSize: 200 * 1024 * 1024 },
    }),
  )
  upload(
    @Param("projectId") projectId: string,
    @UploadedFile() file?: UploadedAssetFile,
  ) {
    if (!file) {
      throw new BadRequestException("请选择需要上传的媒体文件");
    }
    return this.assets.upload(projectId, file);
  }

  @Post("purge-nodes")
  purgeByNodes(
    @Param("projectId") projectId: string,
    @Body() body: PurgeNodeAssetsDto,
  ) {
    return this.assets.removeByNodes(projectId, body);
  }

  @Delete(":assetId")
  remove(
    @Param("projectId") projectId: string,
    @Param("assetId") assetId: string,
  ) {
    return this.assets.remove(projectId, assetId);
  }
}
