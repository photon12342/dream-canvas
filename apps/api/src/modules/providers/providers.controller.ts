import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Query,
} from "@nestjs/common";
import { UpsertProviderDto } from "./dto/upsert-provider.dto";
import { ProvidersService } from "./providers.service";

@Controller("providers")
export class ProvidersController {
  constructor(private readonly providers: ProvidersService) {}

  @Get()
  list(@Query("includeModels") includeModels?: string) {
    return this.providers.list(includeModels === "true");
  }

  @Post()
  upsert(@Body() input: UpsertProviderDto) {
    return this.providers.upsert(input);
  }

  @Delete(":id")
  remove(@Param("id") id: string) {
    return this.providers.remove(id);
  }
}
