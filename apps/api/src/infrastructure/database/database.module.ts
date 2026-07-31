import { Global, Module } from "@nestjs/common";
import { FileDatabaseService } from "./file-database.service";

@Global()
@Module({
  providers: [FileDatabaseService],
  exports: [FileDatabaseService],
})
export class DatabaseModule {}
