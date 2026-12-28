import { ElementShapes, IconPositions, Sizings } from '@likec4/core/styles'
import { describe } from 'vitest'
import { test } from './asserts'

describe('model', () => {
  // https://github.com/likec4/likec4/issues/2049
  test('name does not coflict with hex').valid`
    specification {
      element system
    }
    model {
      aaa-a = system
      aa1 = system
    }`

  test('name does not start with number').invalid`
    specification {
      element system
    }
    model {
      1aa = system
    }`

  // https://github.com/likec4/likec4/issues/2836
  test('name can start with underscore followed by digit').valid`
    specification {
      element system
    }
    model {
      _1password = system
      __1service = system
      _123 = system
    }`

  // https://github.com/likec4/likec4/issues/2057
  test('name does not coflict with Boolean').valid`
    specification {
      element system
    }
    model {
      system truesys
    }`

  test('name on the right side').valid`
    specification {
      element person
    }
    model {
      person user1
      person user2
    }`

  test('name on the left side').valid`
    specification {
      element person
    }
    model {
      user1 = person
      user2 = person
    }`

  for (
    const constv of [
      ...ElementShapes,
      ...IconPositions,
      ...Sizings,
      // Reserved keywords
      'element',
      'model',
      'group',
      'node',
      'deployment',
      'instance',
      'relationship',
    ]
  ) {
    test(`allow element kind "${constv}"`).valid`
      specification {
        element ${constv}
      }
      model {
        ${constv} el1
        el2 = ${constv}
      }`
  }

  // https://github.com/likec4/likec4/issues/3733
  test('allow element named "order"').valid`
    specification {
      element service
    }
    model {
      service order 'Order'
      service other 'Other'
      other -> order
    }`

  test('allow element named "order" next to view order property').valid`
    specification {
      element service
    }
    model {
      service order 'Order'
      service other 'Other'
      other -> order
    }
    views {
      view index {
        order 1
        include order
      }
    }`

  test('allow element named "sizing"').valid`
    specification {
      element service
    }
    model {
      service sizing 'Sizing'
      service other 'Other'
      other -> sizing
    }`

  test('allow element "relationship" and relationship kind "element"').valid`
    specification {
      element relationship
      relationship element
    }
    model {
      relationship el1
      relationship el2 {
        .element el1
      }
    }`

  test('allow elements with names "aws"/"azure"/"tech"/"bootstrap"/"gcp"/"md"').valid`
    specification {
      element element
    }
    model {
      aws = element
      azure = element
      tech = element
      bootstrap = element
      gcp = element
      md = element
    }`

  test('disallow element with name "this"').invalid`
    specification {
      element person
    }
    model {
      person this ""
    }`
  test('disallow element with name "this" via =').invalid`
    specification {
      element person
    }
    model {
      this = person ""
    }`

  test('disallow element with name "it"').invalid`
    specification {
      element person
    }
    model {
      person it ""
    }`

  test('disallow element with name "it" via =').invalid`
    specification {
      element person
    }
    model {
      it = person ""
    }`

  test('allow element with kind "solid" (reserved for line style)').valid`
    specification {
      element solid
    }
    model {
      solid el1
      el2 = solid
    }`

  test('element with title').valid`
    specification {
      element person
    }
    model {
      person user1 'Person1'
      user2 = person 'Person2'
      user3 = person // unnamed
    }`

  test('element with unicode and emoji in title').valid`
    specification {
      element person
    }
    model {
      person user1 'Пользователь 1'
      user2 = person 'Person 👨‍💻'
      user3 = person // unnamed
    }`

  test('element with style').valid`
    specification {
      element person
    }
    model {
      user1 = person {
        style {
          shape person
          color secondary
          border none
          multiple true
          opacity 10%
        }
      }
      user2 = person
    }`

  test('element with tags').valid`
    specification {
      element person
      tag one
      tag two
      tag three
    }
    model {
      user1 = person {
        #one
      }
      user2 = person {
        #one #two
      }
      user3 = person {
        #one, #two
        title 'Person3'
      }
      user4 = person {
        #one, #two
        #three
        title 'Person4'
      }
      user5 = person {
        #one #two, #three;
        title 'Person4'
      }
    }`

  test('fail if name is string').invalid`
    specification {
      element person
    }
    model {
      person 'Person2'
    }
    `

  test('fail if name starts with number').invalid`
    specification {
      element person
    }
    model {
      person 1person
    }
    `

  // TODO: previously this was invalid, but now it's valid
  test('not fail if tag has a space after dash').valid`
    specification {
      element person
      tag one
    }
    model {
      user1 = person {
        # one
      }
    }`

  test('should not fail if comma left after tag').valid`
    specification {
      element person
      tag one
    }
    model {
      user1 = person {
        #one,
      }
    }`

  test('element with nested elements').valid`
    specification {
      element person
      element system
      element component
    }
    model {
      person user1
      user2 = person {
      }
      user3 = person 'Person3'
      component system {
        subsystem = component
        backend = component {
          api = component 'API'
        }
      }
    }`

  test('fail if nested element name is string').invalid`
    specification {
      element person
      element component
    }
    model {
      person user1
      component system {
        component 'Subsystem'
        component backend
      }
    }
    `

  test('element with properties').valid`
    specification {
      element component
      tag one
    }
    model {
      component system {
        #one

        component subsystem {
          title: 'SubSystem';
          description 'Handles subsystem logic';
        }

        component storage {
          title 'Storage'
          style {
            shape: storage
          }
        }
      }
    }`

  test('element with icon').valid`
    specification {
      element component
    }
    model {
      component system1 {
        icon https://icons.terrastruct.com/dev%2Ftypescript.svg
      }
      component system2 {
        style {
          icon: https://icons.terrastruct.com/dev%2Ftypescript.svg
        }
      }
    }`

  test('element with libicon').valid`
    specification {
      element component
    }
    model {
      component system1 {
        icon tech:react
      }
      component system2 {
        style {
          icon aws:rds
        }
      }
      component system3 {
        icon bootstrap:circle
      }
      component system4 {
        style {
          icon bootstrap:circle
        }
      }        
    }`
  test('element with icon none').valid`
    specification {
      element component
    }
    model {
      component system1 {
        icon none
      }
      component system2 {
        style {
          icon none
        }
      }
    }`

  test('element with @ addressing icon').valid`
    specification {
      element component
    }
    model {
      component system1 {
        icon @/images/icon.svg
      }
      component system2 {
        style {
          icon @more/images/icon.svg
        }
      }
      component system3 {
        icon: @assets/icons/test.svg
      }
    }`

  test('element with metada').valid`
    specification {
      element component
    }
    model {
      component system1 {
        metadata {
          arch 'x64'
          platform 'winodws'
        }
      }
      component system2 {
        metadata {
          arch 'x64'
          platform 'linux'
        }
      }
    }`

  // https://github.com/likec4/likec4/issues/3110
  test('element metadata keys can use dynamic view flow keywords').valid`
    specification {
      element component
    }
    model {
      component system1 {
        metadata {
          alt 'alternative'
          opt 'optional'
          par 'parallel group'
          parallel 'parallel group'
          loop 'loop'
          when 'condition'
          if 'condition'
          else 'fallback'
          break 'break'
          try 'try'
          catch 'catch'
          finally 'finally'
        }
      }
    }`
})
