using Eventer.Data;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Eventer.Migrations
{
    [DbContext(typeof(ApplicationDbContext))]
    [Migration("20260328210000_AddProlyteRigLightBeamFrontToEvents")]
    public partial class AddProlyteRigLightBeamFrontToEvents : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<bool>(
                name: "ProlyteRigLightBeamFront",
                table: "Events",
                type: "INTEGER",
                nullable: false,
                defaultValue: false);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(name: "ProlyteRigLightBeamFront", table: "Events");
        }
    }
}
